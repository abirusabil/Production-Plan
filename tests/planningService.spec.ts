/**
 * Case 2 - Integration test: membuktikan alur persistence sungguhan
 * (validate -> balance -> simpan -> baca) memakai SQLite temporer di disk,
 * bukan mock. Menguji juga idempotency, atomicity, dan history.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";

import { createDatabase } from "../server/utils/db";
import { PlanningRepository } from "../server/utils/planningRepository";
import { PlanningService } from "../server/utils/planningService";
import { ValidationError } from "../shared/validation";

let dir: string;
let db: DatabaseSync;
let service: PlanningService;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "pp-test-"));
  db = createDatabase(join(dir, "test.db"));
  // Waktu deterministik supaya urutan history dapat diprediksi.
  let tick = 0;
  const now = () => new Date(1_700_000_000_000 + tick++ * 1000).toISOString();
  service = new PlanningService(new PlanningRepository(db), now);
});

afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("Case 2 - persistence flow", () => {
  it("memproses & menyimpan planning, lalu bisa dibaca kembali", () => {
    const res = service.processPlanning({
      requestCode: "VEH-DEMO-1",
      quantities: [4, 5, 1, 7, 6, 4, 0],
    });

    expect(res.balancedTotal).toBe(res.originalTotal);
    expect(res.originalTotal).toBe(27);
    expect(res.slots.map((s) => s.balancedQuantity)).toEqual([
      4, 5, 4, 5, 5, 4, 0,
    ]);
    // slot nonaktif ditandai benar
    expect(res.slots[6].isActive).toBe(false);

    // Persist sungguhan: baca ulang lewat repository baru.
    const repo = new PlanningRepository(db);
    const loaded = repo.findById(res.planningId);
    expect(loaded?.requestCode).toBe("VEH-DEMO-1");
    expect(loaded?.slots).toHaveLength(7);
  });

  it("RequestCode yang sama tidak membuat transaksi duplikat (idempotent)", () => {
    const first = service.processPlanning({
      requestCode: "VEH-SAME",
      quantities: [1, 1, 1, 1, 1, 1, 1],
    });
    const second = service.processPlanning({
      requestCode: "VEH-SAME",
      quantities: [9, 9, 9, 9, 9, 9, 9], // payload beda, tapi RequestCode sama
    });

    expect(second.planningId).toBe(first.planningId);
    expect(second.idempotentReplay).toBe(true);
    // response konsisten dengan yang pertama, bukan payload kedua.
    expect(second.originalTotal).toBe(first.originalTotal);

    const count = (
      db.prepare("SELECT COUNT(*) AS c FROM Planning").get() as { c: number }
    ).c;
    expect(count).toBe(1);
  });

  it("input tidak valid: melempar ValidationError & TIDAK menyimpan data parsial", () => {
    expect(() =>
      service.processPlanning({
        requestCode: "VEH-BAD",
        quantities: [1, -2, 3.5, 4, 5, 6, 7], // negatif + pecahan
      })
    ).toThrow(ValidationError);

    // Pastikan tidak ada baris tersimpan sama sekali.
    const planning = (
      db.prepare("SELECT COUNT(*) AS c FROM Planning").get() as { c: number }
    ).c;
    const slots = (
      db.prepare("SELECT COUNT(*) AS c FROM PlanningSlot").get() as {
        c: number;
      }
    ).c;
    expect(planning).toBe(0);
    expect(slots).toBe(0);
  });

  it("menolak jumlah slot yang salah dengan menunjuk field", () => {
    try {
      service.processPlanning({ requestCode: "VEH-N", quantities: [1, 2, 3] });
      throw new Error("seharusnya melempar");
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect((e as ValidationError).errors[0].field).toBe("quantities");
    }
  });

  it("history urut terbaru dulu + pagination", () => {
    for (let i = 0; i < 3; i++) {
      service.processPlanning({
        requestCode: `VEH-H${i}`,
        quantities: [i + 1, 0, 0, 0, 0, 0, 0],
      });
    }
    const repo = new PlanningRepository(db);
    const page = repo.listHistory(1, 2);
    expect(page.total).toBe(3);
    expect(page.items).toHaveLength(2);
    // terbaru dulu -> VEH-H2 (dibuat paling akhir)
    expect(page.items[0].requestCode).toBe("VEH-H2");
    expect(page.items[0].activeSlots).toBe(1);
  });
});
