/**
 * GET /api/plannings/:id
 * Detail satu transaksi: input, output, total, status, dan timestamp.
 */
import { PlanningRepository } from "../../utils/planningRepository";
import { getDb } from "../../utils/db";

export default defineEventHandler((event) => {
  const idParam = getRouterParam(event, "id");
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: "PlanningId tidak valid" });
  }

  const repo = new PlanningRepository(getDb());
  const detail = repo.findById(id);
  if (!detail) {
    throw createError({ statusCode: 404, statusMessage: "Planning tidak ditemukan" });
  }
  return detail;
});
