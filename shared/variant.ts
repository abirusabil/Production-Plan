/**
 * Konfigurasi variant. Assessment meminta hanya mengerjakan SATU variant.
 * Variant contoh soal = 7 slot (hari Senin..Minggu).
 *
 * Semua batas/nama dikumpulkan di satu tempat supaya rule mudah diubah saat
 * assessor meminta perubahan langsung (mis. jumlah slot atau batas nilai).
 */


export const CANDIDATE_TOKEN = "VEH-1";

/** Jumlah slot untuk variant ini. */
export const SLOT_COUNT = 7;

/** Nama slot (urut sesuai SlotOrder 1..SLOT_COUNT). */
export const SLOT_NAMES = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const;

/**
 * Batas nilai per slot. Kita memilih menyimpan quantity sebagai INTEGER
 * biasa; batas ini menjaga nilai tetap di dalam Number.isSafeInteger dan
 * mencegah input absurd. Nilai di luar [0, MAX_SLOT_VALUE] ditolak.
 */
export const MAX_SLOT_VALUE = 1_000_000;
