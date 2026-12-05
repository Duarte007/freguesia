import { DateTime } from "@freguesia/core/date";
import { DomainError } from "@freguesia/core";
import type { AddCashEntryInput, CashCategory, CashEntry, CashKind, CashRepository, CashSummary } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check, readPaged } from "./errors";

interface CashRow {
  id: string;
  kind: CashKind;
  category: CashCategory;
  amount_cents: number;
  occurred_on: string;
  description: string | null;
  payment_id: string | null;
}

export class SupabaseCashRepository implements CashRepository {
  constructor(private readonly db: SupabaseClient) {}

  async list(storeId: string, from: string, to: string, limit = 500): Promise<CashEntry[]> {
    const rows = (await readPaged(limit, (from_, to_) =>
      this.db
        .from("cash_entries")
        .select("id, kind, category, amount_cents, occurred_on, description, payment_id")
        .eq("store_id", storeId)
        .is("deleted_at", null)
        .gte("occurred_on", from)
        .lt("occurred_on", to)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .range(from_, to_),
    )) as CashRow[];
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      category: r.category,
      amountCents: r.amount_cents,
      occurredOn: r.occurred_on,
      description: r.description,
      paymentId: r.payment_id,
    }));
  }

  async summary(storeId: string, from: string, to: string): Promise<CashSummary> {
    const rows = check(await this.db.rpc("cash_summary", { p_store_id: storeId, p_from: from, p_to: to })) as Array<{
      in_cents: number | string;
      out_cents: number | string;
    }>;
    return { inCents: Number(rows[0]?.in_cents ?? 0), outCents: Number(rows[0]?.out_cents ?? 0) };
  }

  async add(input: AddCashEntryInput): Promise<void> {
    check(
      await this.db.from("cash_entries").insert({
        store_id: input.storeId,
        kind: input.kind,
        category: input.category,
        amount_cents: input.amountCents,
        occurred_on: input.occurredOn,
        description: input.description,
      }),
    );
  }

  async remove(entryId: string): Promise<void> {
    const rows = check(
      await this.db.from("cash_entries").update({ deleted_at: DateTime.now().toISO() }).eq("id", entryId).is("payment_id", null).select("id"),
    ) as unknown[];
    if (rows.length === 0) throw new DomainError("cash.not_found", "Lançamento não encontrado ou automático.");
  }
}
