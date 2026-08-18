/**
 * Case 1 - Foundation: understand and balance
 *
 * Pure function. Tidak membaca database, UI, waktu, atau global state.
 * Menerima collection angka (rencana awal) dan mengembalikan rencana yang
 * sudah diseimbangkan.
 *
 * Business rules yang dijaga:
 *  - Total hasil = total rencana awal (produksi tidak berubah).
 *  - Slot dengan nilai awal 0 tetap 0 (hari tidak beroperasi).
 *  - Di antara slot aktif, selisih nilai terbesar dan terkecil maksimal 1.
 *  - Sisa pembagian diberikan ke slot dengan rencana awal PALING BESAR;
 *    apabila sama, slot yang muncul lebih dahulu (indeks lebih kecil) menang.
 *  - Input negatif dan pecahan tidak valid.
 *
 * Kompleksitas: waktu O(n log n) (karena sort slot aktif), ruang O(n).
 */

export class InvalidPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidPlanError";
  }
}

/**
 * @param rencanaAwal collection bilangan bulat non-negatif
 * @returns array baru berisi rencana yang sudah seimbang (panjang sama)
 * @throws {InvalidPlanError} bila input bukan array atau ada nilai
 *         negatif / pecahan / bukan angka.
 */
export function balanceProductionPlan(rencanaAwal: number[]): number[] {
  // --- Validasi bentuk & nilai --------------------------------------------
  if (!Array.isArray(rencanaAwal)) {
    throw new InvalidPlanError("Input harus berupa array angka.");
  }

  for (const val of rencanaAwal) {
    // Menolak: string, null, NaN, Infinity, pecahan, dan negatif.
    if (typeof val !== "number" || !Number.isInteger(val) || val < 0) {
      throw new InvalidPlanError(
        `Nilai tidak valid: "${val}". Input harus bilangan bulat non-negatif.`
      );
    }
  }

  const n = rencanaAwal.length;
  const hasil = new Array<number>(n).fill(0);

  // --- Kumpulkan slot aktif (nilai > 0), pertahankan indeks asli ----------
  // map/filter menjaga urutan indeks -> penting untuk tie-breaking di bawah.
  const slotAktif = rencanaAwal
    .map((nilai, indeks) => ({ indeks, nilai }))
    .filter((slot) => slot.nilai > 0);

  if (slotAktif.length === 0) {
    return hasil; // Semua slot nonaktif -> semua tetap 0.
  }

  const total = rencanaAwal.reduce((sum, cur) => sum + cur, 0);

  // --- Bagi rata: setiap slot aktif dapat nilai dasar ---------------------
  const nilaiDasar = Math.floor(total / slotAktif.length);
  const sisa = total % slotAktif.length; // 0 <= sisa < slotAktif.length

  for (const slot of slotAktif) {
    hasil[slot.indeks] = nilaiDasar;
  }

  // --- Distribusi sisa (+1) ke slot prioritas -----------------------------
  // Urutkan menurun berdasarkan rencana AWAL. Array.prototype.sort dijamin
  // stable (ES2019+), sehingga saat nilai awal sama, slot dengan indeks
  // lebih kecil tetap di depan -> "muncul lebih dahulu mendapat prioritas".
  const prioritas = [...slotAktif].sort((a, b) => b.nilai - a.nilai);

  for (let i = 0; i < sisa; i++) {
    hasil[prioritas[i].indeks] += 1;
  }

  return hasil;
}

export default balanceProductionPlan;
