import type { MonthResult, Receivables, ReportsRepository, TopProduct } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./errors";

// bigint columns arrive as numbers or strings depending on size
const n = (v: number | string | null | undefined) => Number(v ?? 0);

export class SupabaseReportsRepository implements ReportsRepository {
  constructor(private readonly db: SupabaseClient) {}

  async monthly(storeId: string, fromMonth: string, months: number): Promise<MonthResult[]> {
    const rows = check(
      await this.db.rpc("store_monthly_report", { p_store_id: storeId, p_from_month: fromMonth, p_months: months }),
    ) as Array<{ month: string; sales_count: number; sales_cents: number | string; cash_in_cents: number | string; cash_out_cents: number | string }>;
    return rows.map((r) => ({
      month: r.month,
      salesCount: r.sales_count,
      salesCents: n(r.sales_cents),
      cashInCents: n(r.cash_in_cents),
      cashOutCents: n(r.cash_out_cents),
    }));
  }

  async topProducts(storeId: string, month: string, limit: number): Promise<TopProduct[]> {
    const rows = check(
      await this.db.rpc("store_top_products", { p_store_id: storeId, p_month: month, p_limit: limit }),
    ) as Array<{ product_id: string; product_name: string; quantity: number | string; total_cents: number | string }>;
    return rows.map((r) => ({ productId: r.product_id, productName: r.product_name, quantity: n(r.quantity), totalCents: n(r.total_cents) }));
  }

  async receivables(storeId: string): Promise<Receivables> {
    const rows = check(await this.db.rpc("store_receivables", { p_store_id: storeId })) as Array<{
      open_cents: number | string;
      open_count: number;
      overdue_cents: number | string;
      overdue_count: number;
    }>;
    const r = rows[0];
    return { openCents: n(r?.open_cents), openCount: r?.open_count ?? 0, overdueCents: n(r?.overdue_cents), overdueCount: r?.overdue_count ?? 0 };
  }
}
