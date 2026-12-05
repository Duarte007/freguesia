import type {
  InvoiceNotificationContext,
  NotificationContextLoader,
  OrderNotificationContext,
  OrderNotificationContextLoader,
  OutboxEvent,
  OutboxRepository,
} from "@freguesia/core";
import { invoiceBalanceCents, parseUserLocale } from "@freguesia/core";
import { DateTime } from "@freguesia/core/date";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./errors";

/** How long a claimed event stays locked before another run may take it again. */
const LOCK_MINUTES = 10;

/** Outbox in public.outbox_events (service role only). */
export class SupabaseOutboxRepository implements OutboxRepository {
  constructor(private readonly service: SupabaseClient) {}

  async claim(limit: number): Promise<OutboxEvent[]> {
    const now = DateTime.now().toISO();
    const due = check(
      await this.service
        .from("outbox_events")
        .select("id, type, payload, attempts")
        .in("status", ["pending", "processing"])
        .lte("next_attempt_at", now)
        .order("next_attempt_at")
        .limit(limit),
    ) as Array<{ id: string; type: string; payload: Record<string, unknown>; attempts: number }>;

    const lockedUntil = DateTime.now().addHours(LOCK_MINUTES / 60).toISO();
    const claimed: OutboxEvent[] = [];
    for (const e of due) {
      // Optimistic lock: only one run can move the row past its current attempts count.
      const rows = check(
        await this.service
          .from("outbox_events")
          .update({ status: "processing", attempts: e.attempts + 1, next_attempt_at: lockedUntil })
          .eq("id", e.id)
          .eq("attempts", e.attempts)
          .select("id"),
      ) as unknown[];
      if (rows.length) claimed.push(e); // attempts = tries before this one
    }
    return claimed;
  }

  async markDone(id: string): Promise<void> {
    check(
      await this.service
        .from("outbox_events")
        .update({ status: "done", processed_at: DateTime.now().toISO(), last_error: null })
        .eq("id", id),
    );
  }

  async markFailed(id: string, error: string, retryAt: string | null): Promise<void> {
    check(
      await this.service
        .from("outbox_events")
        .update(
          retryAt
            ? { status: "pending", next_attempt_at: retryAt, last_error: error.slice(0, 2000) }
            : { status: "failed", processed_at: DateTime.now().toISO(), last_error: error.slice(0, 2000) },
        )
        .eq("id", id),
    );
  }
}

interface ContextRow {
  id: string;
  store_id: string;
  number: number;
  period_month: string;
  status: string;
  total_cents: number;
  paid_cents: number;
  due_date: string;
  stores: { name: string; owner_user_id: string; users: { email: string | null; locale: string | null } | null } | null;
  store_customers: { display_name: string; email: string | null; notify_email: boolean; user_id: string | null; users: { email: string | null; locale: string | null } | null } | null;
}

/** Loads invoice data for notifications with the service role. */
export class SupabaseNotificationContextLoader implements NotificationContextLoader {
  constructor(
    private readonly service: SupabaseClient,
    private readonly appUrl: string,
  ) {}

  async load(invoiceId: string, paymentId: string | null): Promise<InvoiceNotificationContext | null> {
    const inv = check(
      await this.service
        .from("invoices")
        .select(
          "id, store_id, number, period_month, status, total_cents, paid_cents, due_date, stores(name, owner_user_id, users!stores_owner_user_id_fkey(email, locale)), store_customers(display_name, email, notify_email, user_id, users(email, locale))",
        )
        .eq("id", invoiceId)
        .maybeSingle(),
    ) as unknown as ContextRow | null;
    if (!inv) return null;

    let payment: InvoiceNotificationContext["payment"] = null;
    if (paymentId) {
      const p = check(
        await this.service.from("payments").select("amount_cents, paid_on, rejection_reason").eq("id", paymentId).maybeSingle(),
      ) as { amount_cents: number; paid_on: string; rejection_reason: string | null } | null;
      if (p) payment = { amountCents: p.amount_cents, paidOn: p.paid_on, rejectionReason: p.rejection_reason };
    }

    const customer = inv.store_customers;
    const customerEmail = customer?.notify_email ? (customer.users?.email ?? customer.email ?? null) : null;
    const base = this.appUrl.replace(/\/$/, "");
    return {
      storeName: inv.stores?.name ?? "",
      ownerUserId: inv.stores?.owner_user_id ?? null,
      customerUserId: customer?.user_id ?? null,
      ownerEmail: inv.stores?.users?.email ?? null,
      customerName: customer?.display_name ?? "",
      customerEmail,
      invoiceNumber: inv.number,
      periodMonth: inv.period_month,
      totalCents: inv.total_cents,
      balanceCents: invoiceBalanceCents({
        totalCents: inv.total_cents,
        paidCents: inv.paid_cents,
        status: inv.status as "open",
      }),
      dueDate: inv.due_date,
      payment,
      customerInvoiceUrl: `${base}/c/invoices/${inv.id}`,
      ownerInvoiceUrl: `${base}/s/${inv.store_id}/invoices/${inv.id}`,
      ownerLocale: parseUserLocale(inv.stores?.users?.locale),
      customerLocale: parseUserLocale(customer?.users?.locale),
    };
  }
}

interface OrderContextRow {
  id: string;
  store_id: string;
  total_cents: number;
  requested_for: string | null;
  notes: string | null;
  rejection_reason: string | null;
  stores: { name: string; owner_user_id: string; users: { email: string | null; locale: string | null } | null } | null;
  store_customers: { display_name: string; email: string | null; notify_email: boolean; user_id: string | null; users: { email: string | null; locale: string | null } | null } | null;
  order_items: { product_name_snapshot: string; variant_name_snapshot: string; quantity: number }[];
}

/** Loads app-order data for notifications with the service role. */
export class SupabaseOrderNotificationContextLoader implements OrderNotificationContextLoader {
  constructor(
    private readonly service: SupabaseClient,
    private readonly appUrl: string,
  ) {}

  async load(orderId: string): Promise<OrderNotificationContext | null> {
    const o = check(
      await this.service
        .from("orders")
        .select(
          "id, store_id, total_cents, requested_for, notes, rejection_reason, stores(name, owner_user_id, users!stores_owner_user_id_fkey(email, locale)), store_customers(display_name, email, notify_email, user_id, users(email, locale)), order_items(product_name_snapshot, variant_name_snapshot, quantity)",
        )
        .eq("id", orderId)
        .maybeSingle(),
    ) as unknown as OrderContextRow | null;
    if (!o) return null;
    const customer = o.store_customers;
    const base = this.appUrl.replace(/\/$/, "");
    return {
      storeName: o.stores?.name ?? "",
      ownerUserId: o.stores?.owner_user_id ?? null,
      customerUserId: customer?.user_id ?? null,
      ownerEmail: o.stores?.users?.email ?? null,
      customerName: customer?.display_name ?? "",
      customerEmail: customer?.notify_email ? (customer.users?.email ?? customer.email ?? null) : null,
      totalCents: o.total_cents,
      itemsSummary: o.order_items
        .map((i) => `${i.quantity}× ${i.product_name_snapshot}${i.variant_name_snapshot !== "Único" ? ` ${i.variant_name_snapshot}` : ""}`)
        .join(", "),
      requestedFor: o.requested_for,
      notes: o.notes,
      rejectionReason: o.rejection_reason,
      customerOrdersUrl: `${base}/c/orders`,
      ownerOrdersUrl: `${base}/s/${o.store_id}/orders`,
      ownerLocale: parseUserLocale(o.stores?.users?.locale),
      customerLocale: parseUserLocale(customer?.users?.locale),
    };
  }
}
