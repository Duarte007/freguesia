/** Results of one competence month ("YYYY-MM"). */
export interface MonthResult {
  month: string;
  /** Confirmed sales placed in the month (fiado). */
  salesCount: number;
  salesCents: number;
  /** Cash book: money in (invoice payments, cash sales) and out (expenses). */
  cashInCents: number;
  cashOutCents: number;
}

export interface TopProduct {
  productId: string;
  productName: string;
  quantity: number;
  totalCents: number;
}

/** What customers owe the store right now. */
export interface Receivables {
  openCents: number;
  openCount: number;
  overdueCents: number;
  overdueCount: number;
}

export interface ReportsRepository {
  /** One row per month from `fromMonth`, oldest first (at most 24). */
  monthly(storeId: string, fromMonth: string, months: number): Promise<MonthResult[]>;
  /** Best sellers of the month by revenue. */
  topProducts(storeId: string, month: string, limit: number): Promise<TopProduct[]>;
  receivables(storeId: string): Promise<Receivables>;
}
