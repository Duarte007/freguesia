import type { CustomerAccount, CustomerBalance, CustomerRepository, InvitePreview, SaveCustomerInput, StoreCustomer } from "@freguesia/core";
import { DateTime } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check, checkOne } from "./errors";

interface CustomerRow {
  id: string;
  store_id: string;
  user_id: string | null;
  display_name: string;
  email: string | null;
  phone_e164: string | null;
  payment_term_days: number | null;
  default_discount_percent: number | string | null;
  notes: string | null;
  invite_token: string;
}

const COLS =
  "id, store_id, user_id, display_name, email, phone_e164, payment_term_days, default_discount_percent, notes, invite_token";

const toCustomer = (r: CustomerRow): StoreCustomer => ({
  id: r.id,
  storeId: r.store_id,
  userId: r.user_id,
  displayName: r.display_name,
  email: r.email,
  phoneE164: r.phone_e164,
  paymentTermDays: r.payment_term_days,
  defaultDiscountPercent: r.default_discount_percent === null ? null : Number(r.default_discount_percent),
  notes: r.notes,
  inviteToken: r.invite_token,
});

export class SupabaseCustomerRepository implements CustomerRepository {
  constructor(private readonly db: SupabaseClient) {}

  async list(storeId: string): Promise<StoreCustomer[]> {
    const rows = check(
      await this.db.from("store_customers").select(COLS).eq("store_id", storeId).is("deleted_at", null).order("display_name"),
    ) as CustomerRow[];
    return rows.map(toCustomer);
  }

  async findById(id: string): Promise<StoreCustomer | null> {
    const row = check(await this.db.from("store_customers").select(COLS).eq("id", id).is("deleted_at", null).maybeSingle<CustomerRow>());
    return row ? toCustomer(row) : null;
  }

  async save(input: SaveCustomerInput): Promise<StoreCustomer> {
    const fields = {
      display_name: input.displayName,
      email: input.email,
      phone_e164: input.phoneE164,
      payment_term_days: input.paymentTermDays,
      default_discount_percent: input.defaultDiscountPercent,
      notes: input.notes,
    };
    const res = input.id
      ? await this.db.from("store_customers").update(fields).eq("id", input.id).select(COLS).single<CustomerRow>()
      : await this.db.from("store_customers").insert({ ...fields, store_id: input.storeId }).select(COLS).single<CustomerRow>();
    return toCustomer(checkOne(res));
  }

  async softDelete(id: string): Promise<void> {
    check(await this.db.from("store_customers").update({ deleted_at: DateTime.now().toISO() }).eq("id", id));
  }

  async balances(storeId: string): Promise<CustomerBalance[]> {
    const rows = check(
      await this.db
        .from("v_customer_balance")
        .select("store_customer_id, unbilled_cents, unbilled_orders, last_order_at, invoiced_open_cents, overdue_invoices")
        .eq("store_id", storeId),
    ) as Array<{ store_customer_id: string; unbilled_cents: number; unbilled_orders: number; last_order_at: string | null; invoiced_open_cents: number; overdue_invoices: number }>;
    return rows.map((r) => ({
      storeCustomerId: r.store_customer_id,
      unbilledCents: r.unbilled_cents,
      unbilledOrders: r.unbilled_orders,
      lastOrderAt: r.last_order_at,
      invoicedOpenCents: r.invoiced_open_cents,
      overdueInvoices: r.overdue_invoices,
    }));
  }

  async myAccounts(): Promise<CustomerAccount[]> {
    const rows = check(await this.db.rpc("my_customer_accounts")) as Array<{
      store_customer_id: string;
      store_id: string;
      store_name: string;
      store_slug: string;
      display_name: string;
      unbilled_cents: number;
      unbilled_orders: number;
      last_order_at: string | null;
    }>;
    return rows.map((r) => ({
      storeCustomerId: r.store_customer_id,
      storeId: r.store_id,
      storeName: r.store_name,
      storeSlug: r.store_slug,
      displayName: r.display_name,
      unbilledCents: r.unbilled_cents,
      unbilledOrders: r.unbilled_orders,
      lastOrderAt: r.last_order_at,
    }));
  }

  async previewInvite(token: string): Promise<InvitePreview | null> {
    const rows = check(await this.db.rpc("preview_store_invite", { p_token: token })) as Array<{
      store_name: string;
      customer_name: string;
      linked_to_me: boolean;
      linked_to_other: boolean;
    }>;
    const r = rows[0];
    return r
      ? { storeName: r.store_name, customerName: r.customer_name, linkedToMe: r.linked_to_me, linkedToOther: r.linked_to_other }
      : null;
  }

  async acceptInvite(token: string): Promise<string> {
    return checkOne(await this.db.rpc("accept_store_invite", { p_token: token })) as string;
  }
}
