/**
 * Service / business logic. Menjembatani validation + balancing (Case 1) +
 * persistence, tanpa tahu soal HTTP. Bisa dites langsung (lihat
 * tests/planningService.spec.ts).
 */

import { balanceProductionPlan } from "../../logic/balance";
import { validateProcessRequest } from "../../shared/validation";
import { CANDIDATE_TOKEN, SLOT_NAMES } from "../../shared/variant";
import type { PlanningDetailDto, PlanningSlotDto } from "../../shared/types";
import { PlanningRepository } from "./planningRepository";

function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Error && /UNIQUE constraint failed/i.test(err.message)
  );
}

export class PlanningService {
  constructor(
    private repo: PlanningRepository,
    private now: () => string = () => new Date().toISOString()
  ) {}

  /**
   * Alur utama: validasi -> (idempotency) -> balance -> simpan atomically.
   * @throws ValidationError bila input tidak valid (tidak ada data disimpan).
   */
  processPlanning(raw: unknown): PlanningDetailDto {
    // 1. Validasi (melempar ValidationError -> ditangani controller sbagai 422).
    const req = validateProcessRequest(raw);

    // 2. Idempotency: RequestCode yang sama tidak membuat transaksi baru.
    const existing = this.repo.findDetailByRequestCode(req.requestCode);
    if (existing) {
      return { ...existing, idempotentReplay: true };
    }

    // 3. Balancing (pure function Case 1).
    const balanced = balanceProductionPlan(req.quantities);

    // 4. Bentuk slot lengkap.
    const slots: PlanningSlotDto[] = req.quantities.map((original, i) => ({
      slotOrder: i + 1,
      slotName: SLOT_NAMES[i] ?? `Slot ${i + 1}`,
      originalQuantity: original,
      balancedQuantity: balanced[i],
      isActive: original > 0,
    }));

    // 5. Simpan atomically. Bila ada race (RequestCode dobel dari request
    //    paralel), UNIQUE constraint menolak -> ambil yang sudah ada.
    try {
      return this.repo.save({
        requestCode: req.requestCode,
        candidateToken: CANDIDATE_TOKEN,
        createdAt: this.now(),
        status: "COMPLETED",
        slots,
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        const raced = this.repo.findDetailByRequestCode(req.requestCode);
        if (raced) return { ...raced, idempotentReplay: true };
      }
      throw err;
    }
  }
}
