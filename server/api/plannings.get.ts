/**
 * GET /api/plannings?page=1&pageSize=10
 * List history dengan pagination sederhana, urut terbaru.
 */
import { PlanningRepository } from "../utils/planningRepository";
import { getDb } from "../utils/db";

export default defineEventHandler((event) => {
  const q = getQuery(event);
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(q.pageSize) || 10));

  // History adalah operasi baca murni -> pakai repository langsung.
  const repo = new PlanningRepository(getDb());
  return repo.listHistory(page, pageSize);
});
