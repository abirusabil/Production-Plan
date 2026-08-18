-- ============================================================================

PRAGMA foreign_keys = ON;

-- Bersihkan agar script idempotent saat dijalankan ulang.
DROP TABLE IF EXISTS RebalanceRun;
DROP TABLE IF EXISTS PlanningSlot;
DROP TABLE IF EXISTS Planning;

-- ----------------------------------------------------------------------------
-- Task 1 - Schema and constraints
--   PK, FK, UNIQUE RequestCode, NOT NULL, dan CHECK quantity non-negatif.
-- ----------------------------------------------------------------------------
CREATE TABLE Planning (
  PlanningId     INTEGER PRIMARY KEY AUTOINCREMENT,
  RequestCode    TEXT    NOT NULL UNIQUE,               -- idempotency key
  CandidateToken TEXT    NOT NULL,
  CreatedAt      TEXT    NOT NULL,                       -- ISO-8601
  Status         TEXT    NOT NULL CHECK (Status IN ('COMPLETED', 'FAILED'))
);

CREATE TABLE PlanningSlot (
  PlanningId       INTEGER NOT NULL,
  SlotOrder        INTEGER NOT NULL CHECK (SlotOrder >= 1),
  SlotName         TEXT    NOT NULL,
  OriginalQuantity INTEGER NOT NULL CHECK (OriginalQuantity >= 0),
  BalancedQuantity INTEGER NOT NULL CHECK (BalancedQuantity >= 0),
  IsActive         INTEGER NOT NULL CHECK (IsActive IN (0, 1)),
  PRIMARY KEY (PlanningId, SlotOrder),
  FOREIGN KEY (PlanningId) REFERENCES Planning (PlanningId) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- Task 2 - Seed data (>= 10 planning), CandidateToken VEH-1.
--   Mencakup: normal, semua 0, satu slot aktif, tie, total bersisa, nilai besar.
--   Nilai BalancedQuantity dihitung sesuai algoritma balancing Case 1.
-- ----------------------------------------------------------------------------
INSERT INTO Planning (PlanningId, RequestCode, CandidateToken, CreatedAt, Status) VALUES
  (1,  'VEH-SEED-01', 'VEH-1', '2026-08-01T08:00:00Z', 'COMPLETED'), -- normal (sample)
  (2,  'VEH-SEED-02', 'VEH-1', '2026-08-02T08:00:00Z', 'COMPLETED'), -- semua 0
  (3,  'VEH-SEED-03', 'VEH-1', '2026-08-03T08:00:00Z', 'COMPLETED'), -- satu slot aktif
  (4,  'VEH-SEED-04', 'VEH-1', '2026-08-04T08:00:00Z', 'COMPLETED'), -- tie
  (5,  'VEH-SEED-05', 'VEH-1', '2026-08-05T08:00:00Z', 'COMPLETED'), -- total bersisa
  (6,  'VEH-SEED-06', 'VEH-1', '2026-08-06T08:00:00Z', 'COMPLETED'), -- nilai besar
  (7,  'VEH-SEED-07', 'VEH-1', '2026-08-07T08:00:00Z', 'COMPLETED'), -- normal merata
  (8,  'VEH-SEED-08', 'VEH-1', '2026-08-08T08:00:00Z', 'COMPLETED'), -- bersisa 3
  (9,  'VEH-SEED-09', 'VEH-1', '2026-08-09T08:00:00Z', 'COMPLETED'), -- selang-seling 0
  (10, 'VEH-SEED-10', 'VEH-1', '2026-08-10T08:00:00Z', 'COMPLETED'); -- dua slot aktif

-- Slot: (PlanningId, SlotOrder, SlotName, Original, Balanced, IsActive)
INSERT INTO PlanningSlot VALUES
  -- P1 [4,5,1,7,6,4,0] -> [4,5,4,5,5,4,0]  (total 27)
  (1,1,'Senin',4,4,1),(1,2,'Selasa',5,5,1),(1,3,'Rabu',1,4,1),(1,4,'Kamis',7,5,1),
  (1,5,'Jumat',6,5,1),(1,6,'Sabtu',4,4,1),(1,7,'Minggu',0,0,0),
  -- P2 all zero
  (2,1,'Senin',0,0,0),(2,2,'Selasa',0,0,0),(2,3,'Rabu',0,0,0),(2,4,'Kamis',0,0,0),
  (2,5,'Jumat',0,0,0),(2,6,'Sabtu',0,0,0),(2,7,'Minggu',0,0,0),
  -- P3 one active [0,0,9,0,0,0,0]
  (3,1,'Senin',0,0,0),(3,2,'Selasa',0,0,0),(3,3,'Rabu',9,9,1),(3,4,'Kamis',0,0,0),
  (3,5,'Jumat',0,0,0),(3,6,'Sabtu',0,0,0),(3,7,'Minggu',0,0,0),
  -- P4 tie [1,3,3,3,0,0,0] -> [2,3,3,2,0,0,0] (total 10)
  (4,1,'Senin',1,2,1),(4,2,'Selasa',3,3,1),(4,3,'Rabu',3,3,1),(4,4,'Kamis',3,2,1),
  (4,5,'Jumat',0,0,0),(4,6,'Sabtu',0,0,0),(4,7,'Minggu',0,0,0),
  -- P5 remainder [1,2,10,0,0,0,0] -> [4,4,5,0,0,0,0] (total 13)
  (5,1,'Senin',1,4,1),(5,2,'Selasa',2,4,1),(5,3,'Rabu',10,5,1),(5,4,'Kamis',0,0,0),
  (5,5,'Jumat',0,0,0),(5,6,'Sabtu',0,0,0),(5,7,'Minggu',0,0,0),
  -- P6 large [1000000,1000000,1000000,0,0,0,0] -> sama (total 3.000.000)
  (6,1,'Senin',1000000,1000000,1),(6,2,'Selasa',1000000,1000000,1),(6,3,'Rabu',1000000,1000000,1),
  (6,4,'Kamis',0,0,0),(6,5,'Jumat',0,0,0),(6,6,'Sabtu',0,0,0),(6,7,'Minggu',0,0,0),
  -- P7 merata [2,2,2,2,2,2,2] -> sama (total 14)
  (7,1,'Senin',2,2,1),(7,2,'Selasa',2,2,1),(7,3,'Rabu',2,2,1),(7,4,'Kamis',2,2,1),
  (7,5,'Jumat',2,2,1),(7,6,'Sabtu',2,2,1),(7,7,'Minggu',2,2,1),
  -- P8 remainder 3 [5,5,5,5,5,5,1] -> [5,5,5,4,4,4,4] (total 31)
  (8,1,'Senin',5,5,1),(8,2,'Selasa',5,5,1),(8,3,'Rabu',5,5,1),(8,4,'Kamis',5,4,1),
  (8,5,'Jumat',5,4,1),(8,6,'Sabtu',5,4,1),(8,7,'Minggu',1,4,1),
  -- P9 selang-seling [0,3,0,3,0,3,0] -> sama (total 9)
  (9,1,'Senin',0,0,0),(9,2,'Selasa',3,3,1),(9,3,'Rabu',0,0,0),(9,4,'Kamis',3,3,1),
  (9,5,'Jumat',0,0,0),(9,6,'Sabtu',3,3,1),(9,7,'Minggu',0,0,0),
  -- P10 dua slot [7,0,0,0,0,0,3] -> [5,0,0,0,0,0,5] (total 10)
  (10,1,'Senin',7,5,1),(10,2,'Selasa',0,0,0),(10,3,'Rabu',0,0,0),(10,4,'Kamis',0,0,0),
  (10,5,'Jumat',0,0,0),(10,6,'Sabtu',0,0,0),(10,7,'Minggu',3,5,1);

-- ----------------------------------------------------------------------------
-- Task 3 - Total validation query
--   PlanningId, OriginalTotal, BalancedTotal, IsTotalValid (true bila sama).
-- ----------------------------------------------------------------------------
SELECT
  p.PlanningId,
  SUM(s.OriginalQuantity)                                        AS OriginalTotal,
  SUM(s.BalancedQuantity)                                        AS BalancedTotal,
  CASE WHEN SUM(s.OriginalQuantity) = SUM(s.BalancedQuantity)
       THEN 1 ELSE 0 END                                         AS IsTotalValid
FROM Planning p
JOIN PlanningSlot s ON s.PlanningId = p.PlanningId
GROUP BY p.PlanningId
ORDER BY p.PlanningId;

-- ----------------------------------------------------------------------------
-- Task 4 - History query
--   RequestCode, CreatedAt, jumlah slot aktif, total awal, total hasil, status.
--   Urut dari terbaru.
-- ----------------------------------------------------------------------------
SELECT
  p.RequestCode,
  p.CreatedAt,
  SUM(s.IsActive)                                                AS ActiveSlots,
  SUM(s.OriginalQuantity)                                        AS OriginalTotal,
  SUM(s.BalancedQuantity)                                        AS BalancedTotal,
  p.Status
FROM Planning p
JOIN PlanningSlot s ON s.PlanningId = p.PlanningId
GROUP BY p.PlanningId
ORDER BY p.CreatedAt DESC, p.PlanningId DESC;

-- ----------------------------------------------------------------------------
-- Task 5 - Anomaly query
--   Cari planning yang: (a) punya slot NONAKTIF dengan BalancedQuantity > 0,
--   (b) total awal != total hasil, (c) detail slot tidak lengkap (< 7 baris),
--   atau (d) RequestCode ganda (mustahil karena UNIQUE, tapi diperiksa demi
--   robust bila constraint dilepas saat migrasi).
-- ----------------------------------------------------------------------------
SELECT p.PlanningId, p.RequestCode, 'inactive_slot_has_output' AS Anomaly
FROM Planning p
JOIN PlanningSlot s ON s.PlanningId = p.PlanningId
WHERE s.IsActive = 0 AND s.BalancedQuantity > 0

UNION
SELECT p.PlanningId, p.RequestCode, 'total_mismatch'
FROM Planning p
JOIN PlanningSlot s ON s.PlanningId = p.PlanningId
GROUP BY p.PlanningId
HAVING SUM(s.OriginalQuantity) <> SUM(s.BalancedQuantity)

UNION
SELECT p.PlanningId, p.RequestCode, 'incomplete_slots'
FROM Planning p
JOIN PlanningSlot s ON s.PlanningId = p.PlanningId
GROUP BY p.PlanningId
HAVING COUNT(*) <> 7

UNION
SELECT MIN(p.PlanningId), p.RequestCode, 'duplicate_request_code'
FROM Planning p
GROUP BY p.RequestCode
HAVING COUNT(*) > 1;
-- Catatan: pada seed yang benar, query ini mengembalikan 0 baris. Untuk menguji,
-- assessor dapat meng-UPDATE satu BalancedQuantity slot nonaktif menjadi > 0.

-- ----------------------------------------------------------------------------
-- Task 6 - Largest adjustments
--   3 slot dengan perubahan absolut |Balanced - Original| terbesar.
--   Bila sama, pilih SlotOrder lebih kecil (lalu PlanningId lebih kecil).
-- ----------------------------------------------------------------------------
SELECT
  s.PlanningId,
  s.SlotOrder,
  s.SlotName,
  s.OriginalQuantity,
  s.BalancedQuantity,
  ABS(s.BalancedQuantity - s.OriginalQuantity)                  AS AbsChange
FROM PlanningSlot s
ORDER BY AbsChange DESC, s.SlotOrder ASC, s.PlanningId ASC
LIMIT 3;

-- ----------------------------------------------------------------------------
-- Task 7 - Atomic save (transaction script / pseudocode)
--   Menyimpan header + seluruh detail dalam satu transaksi. Bila satu insert
--   gagal, ROLLBACK -> tidak ada data parsial.
-- ----------------------------------------------------------------------------
BEGIN IMMEDIATE TRANSACTION;
  INSERT INTO Planning (RequestCode, CandidateToken, CreatedAt, Status)
  VALUES ('VEH-ATOMIC-DEMO', 'VEH-1', '2026-08-11T08:00:00Z', 'COMPLETED');

  -- last_insert_rowid() = PlanningId header yang baru dibuat.
  INSERT INTO PlanningSlot VALUES
    (last_insert_rowid(),1,'Senin',3,3,1);
  -- ... insert slot 2..7 dengan PlanningId yang sama ...
  -- Jika salah satu insert melanggar CHECK/FK/PK -> seluruh transaksi batal:
COMMIT;
-- Pseudocode aplikasi (lihat server/utils/planningRepository.ts):
--   BEGIN; try { insert header; for slot in slots insert; COMMIT }
--   catch { ROLLBACK; rethrow }  -- header tanpa detail tidak akan tersimpan.

-- ----------------------------------------------------------------------------
-- Task 8 - Latest processing version (RebalanceRun)
--   Konsep versi proses: setiap kali sebuah Planning diproses ulang, dibuat
--   satu RebalanceRun dengan Version bertambah. Query menampilkan hanya run
--   TERBARU per Planning memakai window function.
-- ----------------------------------------------------------------------------
CREATE TABLE RebalanceRun (
  RunId         INTEGER PRIMARY KEY AUTOINCREMENT,
  PlanningId    INTEGER NOT NULL,
  Version       INTEGER NOT NULL,
  CreatedAt     TEXT    NOT NULL,
  BalancedTotal INTEGER NOT NULL,
  Note          TEXT,
  UNIQUE (PlanningId, Version),
  FOREIGN KEY (PlanningId) REFERENCES Planning (PlanningId) ON DELETE CASCADE
);

-- Contoh: Planning 1 diproses 3x, Planning 5 diproses 2x.
INSERT INTO RebalanceRun (PlanningId, Version, CreatedAt, BalancedTotal, Note) VALUES
  (1, 1, '2026-08-01T08:00:00Z', 27, 'run awal'),
  (1, 2, '2026-08-01T09:30:00Z', 27, 'proses ulang'),
  (1, 3, '2026-08-01T10:15:00Z', 27, 'proses ulang final'),
  (5, 1, '2026-08-05T08:00:00Z', 13, 'run awal'),
  (5, 2, '2026-08-05T12:00:00Z', 13, 'proses ulang');

-- Hanya run terbaru per Planning:
SELECT PlanningId, RunId, Version, CreatedAt, BalancedTotal, Note
FROM (
  SELECT r.*,
         ROW_NUMBER() OVER (
           PARTITION BY PlanningId ORDER BY Version DESC, RunId DESC
         ) AS rn
  FROM RebalanceRun r
)
WHERE rn = 1
ORDER BY PlanningId;

-- ----------------------------------------------------------------------------
-- Task 9 - Index proposal
--   Pola akses: cari by RequestCode (idempotency lookup), list by CreatedAt
--   (history urut terbaru), filter by Status.
-- ----------------------------------------------------------------------------
-- RequestCode: sudah UNIQUE -> otomatis ada index unik (lookup idempotency O(log n)).
CREATE INDEX IF NOT EXISTS idx_planning_created_at ON Planning (CreatedAt DESC);
CREATE INDEX IF NOT EXISTS idx_planning_status     ON Planning (Status);
-- Manfaat: mempercepat ORDER BY CreatedAt (history) dan WHERE Status = ?.
-- Biaya   : setiap INSERT/UPDATE Planning harus memperbarui index (write lebih
--           lambat + ruang tambahan). Karena beban baca (history/list) jauh
--           lebih sering daripada tulis, trade-off ini menguntungkan.
--           idx_planning_status ber-cardinality rendah (hanya 2 nilai) sehingga
--           manfaatnya kecil; layak dibuat hanya bila query filter status sering.

-- ----------------------------------------------------------------------------
-- Task 10 - Safe migration (kolom-per-slot -> detail-per-row)
--   Model lama menyimpan tiap slot sebagai kolom (Mon..Sun). Migrasikan ke
--   PlanningSlot (satu baris per slot) dengan validasi sebelum & sesudah.
-- ----------------------------------------------------------------------------
-- Asumsi tabel lama:
--   PlanningOld(PlanningId, RequestCode, CreatedAt, Status,
--               Mon,Tue,Wed,Thu,Fri,Sat,Sun,             -- original
--               MonB,TueB,WedB,ThuB,FriB,SatB,SunB)       -- balanced
--
-- Langkah aman (jalankan dalam satu transaksi + backup dulu):
--
-- (a) VALIDASI SEBELUM: hitung jumlah baris & total agar bisa dibandingkan.
--     SELECT COUNT(*) AS n_old,
--            SUM(Mon+Tue+Wed+Thu+Fri+Sat+Sun) AS orig_total_old
--     FROM PlanningOld;
--
-- (b) MIGRASI header:
--     INSERT INTO Planning (PlanningId, RequestCode, CandidateToken, CreatedAt, Status)
--     SELECT PlanningId, RequestCode, 'VEH-1', CreatedAt, Status
--     FROM PlanningOld;
--
-- (c) UNPIVOT kolom -> baris (7 SELECT digabung UNION ALL):
--     INSERT INTO PlanningSlot (PlanningId,SlotOrder,SlotName,OriginalQuantity,BalancedQuantity,IsActive)
--     SELECT PlanningId,1,'Senin', Mon,MonB,(Mon>0) FROM PlanningOld
--     UNION ALL SELECT PlanningId,2,'Selasa',Tue,TueB,(Tue>0) FROM PlanningOld
--     UNION ALL SELECT PlanningId,3,'Rabu',  Wed,WedB,(Wed>0) FROM PlanningOld
--     UNION ALL SELECT PlanningId,4,'Kamis', Thu,ThuB,(Thu>0) FROM PlanningOld
--     UNION ALL SELECT PlanningId,5,'Jumat', Fri,FriB,(Fri>0) FROM PlanningOld
--     UNION ALL SELECT PlanningId,6,'Sabtu', Sat,SatB,(Sat>0) FROM PlanningOld
--     UNION ALL SELECT PlanningId,7,'Minggu',Sun,SunB,(Sun>0) FROM PlanningOld;
--
-- (d) VALIDASI SESUDAH: jumlah baris slot = 7 * n_old, dan total original sama.
--     SELECT (SELECT COUNT(*) FROM PlanningSlot) AS n_slot_new,   -- harus 7*n_old
--            (SELECT SUM(OriginalQuantity) FROM PlanningSlot) AS orig_total_new; -- = orig_total_old
--     -- Bandingkan dgn hasil langkah (a). Jika tidak cocok -> ROLLBACK.
--
-- (e) Setelah cocok: DROP TABLE PlanningOld (atau rename utk arsip). COMMIT.
-- ============================================================================
