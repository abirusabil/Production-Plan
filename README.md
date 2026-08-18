# Production Plan — Software Engineer Coding Assessment

**Track:** Full-stack · **Stack:** Nuxt 4 + Vue 3 + TypeScript, SQLite (`node:sqlite`), Vitest.

Aplikasi kecil untuk **menyeimbangkan rencana produksi** tanpa mengubah total: input
rencana harian → hasil yang lebih merata → simpan → history & detail.

> **Candidate token:** `VEH-1` — dipakai di `shared/variant.ts` (konstanta
> `CANDIDATE_TOKEN`) dan seluruh seed data `sql/case3.sql`.

---

## Cara menjalankan

**Runtime:** Node.js **>= 22** (butuh modul built-in `node:sqlite`; diuji pada Node
24.12). npm 11. Tidak ada database eksternal / password — SQLite berbasis file.

```bash
npm install          # dependency: nuxt, vue, vue-router, vitest
npm run test         # menjalankan seluruh unit + integration test (Vitest)
npm run dev          # aplikasi di http://localhost:3000
```

Case 3 (SQL murni) dapat dijalankan terpisah:

```bash
sqlite3 case3.db < sql/case3.sql
```

> Catatan: `node:sqlite` masih ditandai *experimental* oleh Node sehingga muncul
> `ExperimentalWarning`. Aman untuk assessment; untuk produksi lihat *Trade-off*.

---

## Struktur & pemisahan tanggung jawab

Business logic dipisah tegas dari UI dan persistence:

```
logic/balance.ts               # Case 1 — pure function balancing (tanpa I/O)
shared/
  variant.ts                   # konfigurasi variant (jumlah slot, nama, batas, token)
  validation.ts                # validasi request (pure, dipakai server & bisa client)
  types.ts                     # tipe bersama server↔client
server/
  utils/db.ts                  # koneksi SQLite + migration schema
  utils/planningRepository.ts  # satu-satunya lapisan yang menyentuh SQL
  utils/planningService.ts     # orkestrasi: validate → balance → simpan atomically
  api/plannings.post.ts        # POST  /api/plannings  (proses)
  api/plannings.get.ts         # GET   /api/plannings  (history + pagination)
  api/plannings/[id].get.ts    # GET   /api/plannings/:id (detail)
app/
  pages/index.vue              # form input + preview hasil + state loading/empty/error/success
  pages/history.vue            # list history
  pages/plannings/[id].vue     # detail satu transaksi
sql/case3.sql                  # Case 3 — DDL, seed, query, migration (10 task)
tests/
  balance.spec.ts              # Case 1 — 7 test wajib + 3 edge + property sweep
  planningService.spec.ts      # Case 2 — integration test dgn SQLite sungguhan
```

---

## Case 1 — Foundation: balancing

**Pendekatan:** *Quota Allocation* dengan *stable sorting*.

### Asumsi
1. Input adalah array bilangan bulat non-negatif. Nilai negatif/pecahan/bukan angka
   ditolak (`InvalidPlanError`).
2. Sorting yang dipakai harus **stable** — saat rencana awal sama, indeks yang lebih
   kecil tetap di depan. `Array.prototype.sort` dijamin stable sejak ES2019.

### Pseudocode
```
Fungsi balance(input):
    validasi input (integer >= 0)
    total    = sum(input)
    aktif    = indeks di mana input[i] > 0
    jika aktif kosong -> kembalikan array 0

    dasar    = floor(total / |aktif|)
    sisa     = total % |aktif|
    hasil    = array 0 sepanjang input
    isi hasil[aktif] dengan `dasar`

    prioritas = aktif diurut menurun berdasarkan input[i]  (stable)
    untuk i dari 0..sisa-1: hasil[prioritas[i]] += 1
    kembalikan hasil
```

### Kompleksitas
- **Waktu** `O(n log n)` (sorting slot aktif). **Ruang** `O(n)`.

### Invariant yang dijaga (dibuktikan oleh test)
- Total hasil = total awal (produksi tidak berubah).
- Slot nilai awal 0 tetap 0.
- Selisih nilai antar-slot aktif ≤ 1.
- Sisa jatuh ke rencana awal terbesar; tie → indeks terkecil.

### Test (`tests/balance.spec.ts`)
7 test wajib (sample, habis dibagi, bersisa, semua 0, satu slot aktif, tie, input
invalid) + **3 edge case buatan**:
1. **Array kosong** → cegah `division-by-zero`/`[NaN]` saat tak ada slot aktif.
2. **Slot 0 di tengah** → cegah tie-breaking memakai posisi relatif (setelah filter),
   bukan indeks asli.
3. **Sisa ≈ jumlah slot aktif** → cegah off-by-one saat distribusi sisa merusak total.

Plus **property sweep 500 input acak** yang memverifikasi seluruh invariant — bukan
mencocokkan output hard-coded (assessor memakai input tersembunyi).

---

## Case 2 — Application & persistence

### Model data & alasannya
- **Planning** (header): `PlanningId`, `RequestCode` (**UNIQUE** → idempotency),
  `CandidateToken`, `CreatedAt`, `Status`.
- **PlanningSlot** (detail-per-row): `(PlanningId, SlotOrder)` PK, `SlotName`,
  `OriginalQuantity`, `BalancedQuantity`, `IsActive`, FK ke Planning.

Alasan **detail-per-row** (bukan kolom per hari): jumlah slot bisa berubah antar
variant, query agregat (total, jumlah slot aktif) jadi sederhana, dan schema tak perlu
diubah bila jumlah slot berbeda.

### Endpoint
| Action | Endpoint | Perilaku |
|---|---|---|
| Create/process | `POST /api/plannings` | Validasi → balancing → simpan atomically → detail. `201` baru / `200` replay. |
| List history | `GET /api/plannings?page&pageSize` | Pagination sederhana, urut terbaru. |
| View detail | `GET /api/plannings/:id` | Input, output, total, status, timestamp. |
| Repeat RequestCode | `POST` dgn RequestCode sama | Tidak membuat data baru; kembalikan transaksi lama (`idempotentReplay`). |
| Invalid request | `POST` payload salah | `422` + daftar `field`/`slot` bermasalah. |

### Jaminan
- **Idempotency:** `RequestCode` dicek dulu; UNIQUE constraint juga menahan race
  request paralel (service menangkap pelanggaran lalu mengembalikan data yang ada).
- **Atomicity:** header + seluruh slot disimpan dalam satu transaksi
  (`BEGIN IMMEDIATE … COMMIT`); gagal → `ROLLBACK`, tak ada data parsial.
- **Validasi:** jumlah slot, tipe angka, negatif, pecahan, dan batas nilai
  (`MAX_SLOT_VALUE`). Semua error dikumpulkan, menunjuk field/slot.
- **UI state:** halaman menangani *loading*, *empty*, *success*, dan *error*.
- **Tidak ada secret** di repo (SQLite file, di-`.gitignore`).

Integration test (`tests/planningService.spec.ts`) membuktikan alur persistence pada
SQLite sungguhan: simpan+baca, idempotency (tanpa duplikat), tidak menyimpan data
parsial saat invalid, dan history urut terbaru + pagination.

---

## Case 3 — Database, integrity, advanced reasoning

Seluruh jawaban ada di [`sql/case3.sql`](sql/case3.sql), dialek SQLite, tiap task
diberi komentar nomor:

1. **Schema & constraints** — PK, FK, UNIQUE RequestCode, NOT NULL, CHECK non-negatif.
2. **Seed ≥ 10 planning** — mencakup normal, semua 0, satu slot aktif, tie, bersisa,
   nilai besar; token `VEH-1`.
3. **Total validation** — `IsTotalValid` benar hanya bila total awal = total hasil.
4. **History** — RequestCode, CreatedAt, slot aktif, total awal/hasil, status; terbaru dulu.
5. **Anomaly** — slot nonaktif ber-output, total tak sama, detail < 7 baris, RequestCode ganda.
6. **Largest adjustments** — 3 perubahan absolut terbesar; tie → SlotOrder terkecil.
7. **Atomic save** — transaction script + pseudocode (rollback bila gagal).
8. **RebalanceRun** — versi proses; tampilkan hanya run terbaru per Planning (window function).
9. **Index proposal** — index `CreatedAt`, `Status`; analisis manfaat vs biaya write.
10. **Safe migration** — kolom-per-slot → detail-per-row, dengan validasi sebelum & sesudah.

---

## Asumsi

- Variant = 7 slot (Senin–Minggu), sesuai contoh soal. Diubah lewat `shared/variant.ts`.
- `MAX_SLOT_VALUE = 1_000_000` sebagai batas nilai per slot (menjaga integer aman &
  menolak input absurd).
- `RequestCode` dibuat client (tombol "Baru" di UI) dan bersifat unik.
- Status akhir sukses = `COMPLETED`. Proses gagal (validasi) tidak menyimpan apa pun.

## Trade-off

- **`node:sqlite`**: dipilih karena bawaan Node (tanpa native build / dependency /
  secret) dan relational. Kekurangan: status experimental dan tidak untuk konkurensi
  tinggi. Karena akses DB diisolasi di repository, migrasi ke Postgres hanya menyentuh
  satu lapisan.
- **Transaksi manual** (`BEGIN/COMMIT/ROLLBACK`) alih-alih helper: `node:sqlite` belum
  punya helper transaksi seperti better-sqlite3; dibungkus di repository agar aman.
- **Validasi terpusat** di `shared/validation.ts` supaya server & client konsisten.

## Referensi
- Nuxt docs — https://nuxt.com/docs
- Node `node:sqlite` — https://nodejs.org/api/sqlite.html
- `Array.prototype.sort` stability (ES2019) — MDN
