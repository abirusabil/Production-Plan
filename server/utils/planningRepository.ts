/**
 * Repository: satu-satunya lapisan yang menyentuh SQL. Business logic dan
 * controller tidak tahu bentuk tabel. Memudahkan penggantian DB.
 */

import type { DatabaseSync } from "node:sqlite";
import type {
  HistoryPage,
  PlanningDetailDto,
  PlanningSlotDto,
} from "../../shared/types";

interface PlanningRow {
  PlanningId: number;
  RequestCode: string;
  CandidateToken: string;
  CreatedAt: string;
  Status: string;
}

interface SlotRow {
  SlotOrder: number;
  SlotName: string;
  OriginalQuantity: number;
  BalancedQuantity: number;
  IsActive: number;
}

export interface NewPlanning {
  requestCode: string;
  candidateToken: string;
  createdAt: string;
  status: "COMPLETED";
  slots: PlanningSlotDto[];
}

export class PlanningRepository {
  constructor(private db: DatabaseSync) {}

  /** Cari header planning berdasarkan RequestCode (untuk idempotency). */
  findIdByRequestCode(requestCode: string): number | null {
    const row = this.db
      .prepare("SELECT PlanningId FROM Planning WHERE RequestCode = ?")
      .get(requestCode) as { PlanningId: number } | undefined;
    return row ? row.PlanningId : null;
  }

  /**
   * Simpan header + seluruh slot secara ATOMIC. Bila satu insert gagal,
   * transaksi di-rollback sehingga tidak ada data parsial.
   */
  save(input: NewPlanning): PlanningDetailDto {
    const db = this.db;
    db.exec("BEGIN IMMEDIATE");
    try {
      const res = db
        .prepare(
          `INSERT INTO Planning (RequestCode, CandidateToken, CreatedAt, Status)
           VALUES (?, ?, ?, ?)`
        )
        .run(
          input.requestCode,
          input.candidateToken,
          input.createdAt,
          input.status
        );
      const planningId = Number(res.lastInsertRowid);

      const slotStmt = db.prepare(
        `INSERT INTO PlanningSlot
           (PlanningId, SlotOrder, SlotName, OriginalQuantity, BalancedQuantity, IsActive)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const s of input.slots) {
        slotStmt.run(
          planningId,
          s.slotOrder,
          s.slotName,
          s.originalQuantity,
          s.balancedQuantity,
          s.isActive ? 1 : 0
        );
      }

      db.exec("COMMIT");
      return this.findById(planningId)!;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  findById(planningId: number): PlanningDetailDto | null {
    const header = this.db
      .prepare("SELECT * FROM Planning WHERE PlanningId = ?")
      .get(planningId) as PlanningRow | undefined;
    if (!header) return null;

    const slots = this.db
      .prepare(
        "SELECT * FROM PlanningSlot WHERE PlanningId = ? ORDER BY SlotOrder"
      )
      .all(planningId) as SlotRow[];

    return this.toDetail(header, slots);
  }

  findDetailByRequestCode(requestCode: string): PlanningDetailDto | null {
    const id = this.findIdByRequestCode(requestCode);
    return id === null ? null : this.findById(id);
  }

  listHistory(page: number, pageSize: number): HistoryPage {
    const total = (
      this.db.prepare("SELECT COUNT(*) AS c FROM Planning").get() as {
        c: number;
      }
    ).c;

    const rows = this.db
      .prepare(
        `SELECT
           p.PlanningId,
           p.RequestCode,
           p.Status,
           p.CreatedAt,
           COALESCE(SUM(s.IsActive), 0)              AS ActiveSlots,
           COALESCE(SUM(s.OriginalQuantity), 0)      AS OriginalTotal,
           COALESCE(SUM(s.BalancedQuantity), 0)      AS BalancedTotal
         FROM Planning p
         LEFT JOIN PlanningSlot s ON s.PlanningId = p.PlanningId
         GROUP BY p.PlanningId
         ORDER BY p.CreatedAt DESC, p.PlanningId DESC
         LIMIT ? OFFSET ?`
      )
      .all(pageSize, (page - 1) * pageSize) as Array<{
      PlanningId: number;
      RequestCode: string;
      Status: string;
      CreatedAt: string;
      ActiveSlots: number;
      OriginalTotal: number;
      BalancedTotal: number;
    }>;

    return {
      page,
      pageSize,
      total,
      items: rows.map((r) => ({
        planningId: r.PlanningId,
        requestCode: r.RequestCode,
        status: r.Status as "COMPLETED",
        createdAt: r.CreatedAt,
        activeSlots: r.ActiveSlots,
        originalTotal: r.OriginalTotal,
        balancedTotal: r.BalancedTotal,
      })),
    };
  }

  private toDetail(header: PlanningRow, slots: SlotRow[]): PlanningDetailDto {
    const mapped: PlanningSlotDto[] = slots.map((s) => ({
      slotOrder: s.SlotOrder,
      slotName: s.SlotName,
      originalQuantity: s.OriginalQuantity,
      balancedQuantity: s.BalancedQuantity,
      isActive: s.IsActive === 1,
    }));
    return {
      planningId: header.PlanningId,
      requestCode: header.RequestCode,
      candidateToken: header.CandidateToken,
      status: header.Status as "COMPLETED",
      createdAt: header.CreatedAt,
      originalTotal: mapped.reduce((a, s) => a + s.originalQuantity, 0),
      balancedTotal: mapped.reduce((a, s) => a + s.balancedQuantity, 0),
      slots: mapped,
    };
  }
}
