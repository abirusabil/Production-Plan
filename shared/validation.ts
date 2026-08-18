/**
 * Validasi request planning. Pure & tidak bergantung pada framework, jadi
 * bisa dipakai di server maupun (untuk feedback cepat) di client.
 *
 * Mengembalikan daftar error yang menunjuk field/slot bermasalah, sesuai
 * requirement "Pesan error menunjukkan field/slot yang bermasalah".
 */

import { MAX_SLOT_VALUE, SLOT_COUNT } from "./variant";
import type { ProcessPlanningRequest } from "./types";

export interface FieldError {
  field: string; // mis. "requestCode" atau "quantities[2]"
  message: string;
}

export class ValidationError extends Error {
  errors: FieldError[];
  constructor(errors: FieldError[]) {
    super(`Validasi gagal: ${errors.map((e) => e.field).join(", ")}`);
    this.name = "ValidationError";
    this.errors = errors;
  }
}

/**
 * Memvalidasi payload mentah (mis. dari body HTTP) dan mengembalikan bentuk
 * yang sudah ternormalisasi & pasti aman. Melempar ValidationError bila ada
 * pelanggaran (mengumpulkan SEMUA error, bukan berhenti di error pertama).
 */
export function validateProcessRequest(raw: unknown): ProcessPlanningRequest {
  const errors: FieldError[] = [];

  if (typeof raw !== "object" || raw === null) {
    throw new ValidationError([
      { field: "body", message: "Body harus berupa objek JSON." },
    ]);
  }

  const body = raw as Record<string, unknown>;

  // --- requestCode --------------------------------------------------------
  const requestCode = body.requestCode;
  if (typeof requestCode !== "string" || requestCode.trim() === "") {
    errors.push({
      field: "requestCode",
      message: "RequestCode wajib diisi dan berupa string non-kosong.",
    });
  } else if (requestCode.length > 100) {
    errors.push({
      field: "requestCode",
      message: "RequestCode maksimal 100 karakter.",
    });
  }

  // --- quantities ---------------------------------------------------------
  const quantities = body.quantities;
  if (!Array.isArray(quantities)) {
    errors.push({
      field: "quantities",
      message: "quantities harus berupa array angka.",
    });
  } else {
    if (quantities.length !== SLOT_COUNT) {
      errors.push({
        field: "quantities",
        message: `Jumlah slot harus tepat ${SLOT_COUNT}, diterima ${quantities.length}.`,
      });
    }
    quantities.forEach((q, i) => {
      if (typeof q !== "number" || Number.isNaN(q)) {
        errors.push({
          field: `quantities[${i}]`,
          message: "Nilai harus berupa angka.",
        });
      } else if (!Number.isInteger(q)) {
        errors.push({
          field: `quantities[${i}]`,
          message: "Angka pecahan tidak valid.",
        });
      } else if (q < 0) {
        errors.push({
          field: `quantities[${i}]`,
          message: "Nilai negatif tidak valid.",
        });
      } else if (q > MAX_SLOT_VALUE) {
        errors.push({
          field: `quantities[${i}]`,
          message: `Nilai melebihi batas ${MAX_SLOT_VALUE}.`,
        });
      }
    });
  }

  if (errors.length > 0) {
    throw new ValidationError(errors);
  }

  return {
    requestCode: (requestCode as string).trim(),
    quantities: quantities as number[],
  };
}
