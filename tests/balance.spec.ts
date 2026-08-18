import { describe, it, expect } from "vitest";
import { balanceProductionPlan, InvalidPlanError } from "../logic/balance";

/**
 * Helper invariant: memeriksa aturan bisnis berlaku untuk sepasang
 * (input, output) apa pun. Dipakai supaya test membuktikan properti,
 * bukan sekadar mencocokkan output hard-coded.
 */
function assertInvariants(input: number[], output: number[]) {
  const totalIn = input.reduce((a, b) => a + b, 0);
  const totalOut = output.reduce((a, b) => a + b, 0);

  // 1. Total tidak berubah.
  expect(totalOut).toBe(totalIn);

  // 2. Panjang sama.
  expect(output.length).toBe(input.length);

  // 3. Slot nonaktif (awal 0) tetap 0.
  input.forEach((v, i) => {
    if (v === 0) expect(output[i]).toBe(0);
  });

  // 4. Selisih slot aktif maksimal 1.
  const aktif = output.filter((_, i) => input[i] > 0);
  if (aktif.length > 0) {
    expect(Math.max(...aktif) - Math.min(...aktif)).toBeLessThanOrEqual(1);
  }
}

describe("Case 1 - balanceProductionPlan (7 test wajib)", () => {
  it("1. sample: sesuai contoh soal", () => {
    const input = [4, 5, 1, 7, 6, 4, 0];
    const output = balanceProductionPlan(input);
    expect(output).toEqual([4, 5, 4, 5, 5, 4, 0]);
    assertInvariants(input, output);
  });

  it("2. total habis dibagi: semua slot aktif nilainya sama", () => {
    const input = [2, 4, 6]; // total 12, 3 slot aktif -> 4 masing-masing
    const output = balanceProductionPlan(input);
    expect(output).toEqual([4, 4, 4]);
    assertInvariants(input, output);
  });

  it("3. total bersisa: sisa ke slot rencana awal terbesar", () => {
    const input = [1, 2, 10]; // total 13, 3 aktif -> base 4, sisa 1 -> idx2
    const output = balanceProductionPlan(input);
    expect(output).toEqual([4, 4, 5]);
    assertInvariants(input, output);
  });

  it("4. semua 0: hasil tetap semua 0", () => {
    const input = [0, 0, 0, 0];
    const output = balanceProductionPlan(input);
    expect(output).toEqual([0, 0, 0, 0]);
    assertInvariants(input, output);
  });

  it("5. hanya satu slot aktif: nilai terkumpul di slot itu", () => {
    const input = [0, 0, 9, 0];
    const output = balanceProductionPlan(input);
    expect(output).toEqual([0, 0, 9, 0]);
    assertInvariants(input, output);
  });

  it("6. tie: rencana awal sama -> slot yang muncul lebih dahulu menang", () => {
    // total 10, 4 aktif -> base 2, sisa 2. Tiga slot bernilai sama (3);
    // saat tie, dua indeks terkecil (1 dan 2) yang dapat +1, bukan idx 3.
    const input = [1, 3, 3, 3];
    const output = balanceProductionPlan(input);
    expect(output).toEqual([2, 3, 3, 2]);
    assertInvariants(input, output);
  });

  it("7. input tidak valid: negatif & pecahan dilempar sebagai error", () => {
    expect(() => balanceProductionPlan([-1, 2, 3])).toThrow(InvalidPlanError);
    expect(() => balanceProductionPlan([1.5, 2, 3])).toThrow(InvalidPlanError);
    // @ts-expect-error menguji input runtime yang salah tipe
    expect(() => balanceProductionPlan(["5", 2])).toThrow(InvalidPlanError);
    // @ts-expect-error bukan array
    expect(() => balanceProductionPlan(null)).toThrow(InvalidPlanError);
  });
});

describe("Case 1 - 3 edge case tambahan (buatan sendiri)", () => {
  /**
   * EDGE 1 - Array kosong.
   * Bug yang dicegah: crash / NaN akibat pembagian 0 (total/0) ketika tidak
   * ada slot aktif. Harus mengembalikan array kosong, bukan [NaN].
   */
  it("edge 1. array kosong -> array kosong (tanpa div-by-zero)", () => {
    const output = balanceProductionPlan([]);
    expect(output).toEqual([]);
  });

  /**
   * EDGE 2 - Slot aktif diselingi slot nonaktif di tengah.
   * Bug yang dicegah: tie-breaking memakai posisi di antara slot AKTIF, bukan
   * indeks asli. Di sini nilai awal sama (5) tapi terpisah oleh 0; sisa harus
   * jatuh ke indeks asli terkecil (0 lalu 2), bukan bergeser karena filter.
   */
  it("edge 2. slot 0 di tengah tidak menggeser prioritas indeks asli", () => {
    const input = [5, 0, 5, 0, 5]; // total 15, 3 aktif -> base 5, sisa 0
    const output = balanceProductionPlan(input);
    expect(output).toEqual([5, 0, 5, 0, 5]);
    assertInvariants(input, output);

    // Kasus bersisa untuk benar-benar menguji prioritas indeks asli:
    const input2 = [4, 0, 4, 0, 4]; // total 12, 3 aktif -> base 4, sisa 0
    expect(balanceProductionPlan(input2)).toEqual([4, 0, 4, 0, 4]);

    const input3 = [4, 0, 4, 0, 5]; // total 13, base 4, sisa 1 -> idx4 (nilai 5)
    expect(balanceProductionPlan(input3)).toEqual([4, 0, 4, 0, 5]);
  });

  /**
   * EDGE 3 - Sisa besar mendekati jumlah slot aktif.
   * Bug yang dicegah: off-by-one saat mendistribusikan sisa (mis. loop
   * <= bukan <), yang akan menambah +1 ke terlalu banyak slot dan merusak
   * invariant total. Di sini sisa = jumlahAktif - 1 (hampir semua dapat +1).
   */
  it("edge 3. sisa hampir sebanyak slot aktif tetap menjaga total", () => {
    const input = [1, 1, 1, 1, 3]; // total 7, 5 aktif -> base 1, sisa 2
    const output = balanceProductionPlan(input);
    // sisa 2 -> dua nilai awal terbesar: idx4(3) lalu tie idx0..3(1) -> idx0
    expect(output).toEqual([2, 1, 1, 1, 2]);
    assertInvariants(input, output);
  });
});

describe("Case 1 - property/invariant sweep", () => {
  it("menjaga invariant untuk banyak input acak", () => {
    const rand = (seed: number) => {
      // LCG deterministik supaya test reproducible.
      let s = seed >>> 0;
      return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    };
    const next = rand(12345);

    for (let t = 0; t < 500; t++) {
      const len = 1 + Math.floor(next() * 10);
      const input = Array.from({ length: len }, () =>
        Math.floor(next() * 12)
      );
      const output = balanceProductionPlan(input);
      assertInvariants(input, output);
    }
  });
});
