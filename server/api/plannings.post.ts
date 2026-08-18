/**
 * POST /api/plannings
 * Validasi -> balancing -> simpan atomically -> kembalikan detail hasil.
 * RequestCode yang diulang tidak membuat data baru (idempotent).
 */
import { ValidationError } from "../../shared/validation";
import { getPlanningService } from "../utils/service";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const service = getPlanningService();

  try {
    const detail = service.processPlanning(body);
    // 200 untuk replay idempotent, 201 untuk transaksi baru.
    setResponseStatus(event, detail.idempotentReplay ? 200 : 201);
    return detail;
  } catch (err) {
    if (err instanceof ValidationError) {
      throw createError({
        statusCode: 422,
        statusMessage: "Unprocessable Entity",
        data: { errors: err.errors },
      });
    }
    throw err;
  }
});
