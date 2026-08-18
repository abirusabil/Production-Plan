/** Tipe data bersama antara server (API/persistence) dan client (UI). */

export type PlanningStatus = "COMPLETED";

/** Payload yang dikirim client untuk memproses sebuah planning. */
export interface ProcessPlanningRequest {
  requestCode: string;
  quantities: number[];
}

/** Satu baris slot pada hasil/detail. */
export interface PlanningSlotDto {
  slotOrder: number;
  slotName: string;
  originalQuantity: number;
  balancedQuantity: number;
  isActive: boolean;
}

/** Detail lengkap satu transaksi planning. */
export interface PlanningDetailDto {
  planningId: number;
  requestCode: string;
  candidateToken: string;
  status: PlanningStatus;
  createdAt: string;
  originalTotal: number;
  balancedTotal: number;
  slots: PlanningSlotDto[];
  /** true bila transaksi ini dikembalikan dari RequestCode yang sudah ada. */
  idempotentReplay?: boolean;
}

/** Ringkasan untuk list history. */
export interface PlanningSummaryDto {
  planningId: number;
  requestCode: string;
  status: PlanningStatus;
  createdAt: string;
  activeSlots: number;
  originalTotal: number;
  balancedTotal: number;
}

export interface HistoryPage {
  items: PlanningSummaryDto[];
  page: number;
  pageSize: number;
  total: number;
}
