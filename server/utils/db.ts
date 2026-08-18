/**
 * Koneksi database (SQLite via `node:sqlite`, built-in Node >= 22).
 *
 * Alasan pemilihan:
 *  - Relational (memenuhi requirement Full-stack) namun file-based, jadi
 *    tidak ada secret/password DB yang tersimpan di repo.
 *  - Bawaan Node, tanpa native compilation / dependency tambahan.
 *  Trade-off: API `node:sqlite` masih ditandai experimental (memunculkan
 *  warning). Untuk produksi bisa diganti Postgres tanpa mengubah service
 *  layer karena akses DB diisolasi di repository.
 */

import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS Planning (
  PlanningId     INTEGER PRIMARY KEY AUTOINCREMENT,
  RequestCode    TEXT    NOT NULL UNIQUE,
  CandidateToken TEXT    NOT NULL,
  CreatedAt      TEXT    NOT NULL,
  Status         TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS PlanningSlot (
  PlanningId       INTEGER NOT NULL,
  SlotOrder        INTEGER NOT NULL,
  SlotName         TEXT    NOT NULL,
  OriginalQuantity INTEGER NOT NULL CHECK (OriginalQuantity >= 0),
  BalancedQuantity INTEGER NOT NULL CHECK (BalancedQuantity >= 0),
  IsActive         INTEGER NOT NULL CHECK (IsActive IN (0, 1)),
  PRIMARY KEY (PlanningId, SlotOrder),
  FOREIGN KEY (PlanningId) REFERENCES Planning (PlanningId) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_planning_created_at ON Planning (CreatedAt DESC);
CREATE INDEX IF NOT EXISTS idx_planning_status     ON Planning (Status);
`;

/** Membuat/menyiapkan database pada path tertentu (dipakai juga oleh test). */
export function createDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(resolve(dbPath)), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  return db;
}

let singleton: DatabaseSync | null = null;

/** Singleton untuk runtime server. Path bisa di-override lewat env. */
export function getDb(): DatabaseSync {
  if (!singleton) {
    const path = process.env.DB_PATH ?? "data/production-plan.db";
    singleton = createDatabase(path);
  }
  return singleton;
}
