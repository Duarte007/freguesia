import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { DateTime, isPixReady, invoiceBalanceCents } from "@freguesia/core";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderRow } from "@/components/store/order-row";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { brl, dateBr, phoneBr } from "@/lib/format";
import { shiftMonth } from "@/lib/invoice";
import { requireStore } from "@/server/auth";
import { CustomerForm } from "../customer-form";
import { CloseInvoice } from "./close-invoice";
import { DeleteCustomer } from "./delete-customer";
import { InviteLink } from "./invite-link";
import { BackLink } from "@/components/ui/back-link";

export const generateMetadata = metaTitle("customers", "customer");

const HISTORY_LIMIT = 300;

async function Detail({ storeId, customerId, edit }: { storeId: string; customerId: string; edit: boolean }) {
  const { ctx, store } = await requireStore(storeId);
  const customer = await ctx.customers.findById(customerId);
  if (!customer || customer.storeId !== storeId) notFound();
  if (edit) return <CustomerForm storeId={storeId} customer={customer} defaultTerm={store.defaultPaymentTermDays} />;

  const [orders, balances, invoices, t, { INVOICE_STATUS, monthLabel, salesCount }] = await Promise.all([
    ctx.sales.list({ storeId, storeCustomerId: customerId, salesOnly: true, limit: HISTORY_LIMIT }),
    ctx.customers.balances(storeId),
    ctx.invoices.list({ storeId, storeCustomerId: customerId, limit: 12 }),
    getTranslations("customers"),
    getLabels(),
  ]);
  const current = DateTime.now().competenceMonth();
  const months = [0, -1, -2, -3].map((d) => shiftMonth(current, d)).map((m) => ({ value: m, label: monthLabel(m) }));
  const lastOpenMonth = orders.find((o) => o.status === "confirmed" && !o.invoiceId);
  const defaultMonth = lastOpenMonth ? DateTime.parse(lastOpenMonth.orderedAt).competenceMonth() : current;
  const b = balances.find((x) => x.storeCustomerId === customerId);
  const byMonth = new Map<string, typeof orders>();
  for (const o of orders) {
    const k = DateTime.parse(o.orderedAt).competenceMonth();
    byMonth.set(k, [...(byMonth.get(k) ?? []), o]);
  }
  const waText = encodeURIComponent(t("whatsappBalance", { name: customer.displayName, store: store.name, amount: brl(b?.unbilledCents ?? 0) }));

  return (
    <div className="grid gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{customer.displayName}</h1>
          <p className="text-sm text-muted">{[phoneBr(customer.phoneE164), customer.email].filter(Boolean).join(" · ") || t("noContact")}</p>
        </div>
        <Link href={`?edit=1`} className="text-sm text-brand">{t("edit")}</Link>
      </div>

      <Card className="grid gap-1 bg-brand-soft">
        <p className="text-sm text-muted">{t("openUnbilled")}</p>
        <p className="text-3xl font-semibold">{brl(b?.unbilledCents ?? 0)}</p>
        <p className="text-sm text-muted">
          {salesCount(b?.unbilledOrders ?? 0)} · {t("termShort", { days: customer.paymentTermDays ?? store.defaultPaymentTermDays })}
          {customer.defaultDiscountPercent ? ` · ${t("discountShort", { percent: customer.defaultDiscountPercent })}` : ""}
        </p>
        {b?.invoicedOpenCents ? (
          <p className="text-sm">
            + {t("inOpenInvoices", { amount: brl(b.invoicedOpenCents) })}
            {b.overdueInvoices ? <span className="text-danger"> · {t("overdueCount", { count: b.overdueInvoices })}</span> : null}
          </p>
        ) : null}
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <LinkButton href={`/s/${storeId}/sell?customer=${customer.id}`}>+ {t("sale")}</LinkButton>
        {customer.phoneE164 ? (
          <LinkButton href={`https://wa.me/${customer.phoneE164.replace("+", "")}?text=${waText}`} target="_blank" variant="secondary">
            WhatsApp
          </LinkButton>
        ) : (
          <LinkButton href="?edit=1" variant="secondary">{t("addWhatsapp")}</LinkButton>
        )}
      </div>

      {b?.unbilledOrders ? (
        <CloseInvoice
          storeId={storeId}
          customerId={customer.id}
          months={months.some((m) => m.value === defaultMonth) ? months : [{ value: defaultMonth, label: monthLabel(defaultMonth) }, ...months]}
          defaultMonth={defaultMonth}
          termDays={customer.paymentTermDays ?? store.defaultPaymentTermDays}
          pixReady={isPixReady(store)}
        />
      ) : null}

      {invoices.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="font-semibold">{t("invoices")}</h2>
          <Card className="divide-y divide-border p-0">
            {invoices.map((i) => (
              <Link key={i.id} href={`/s/${storeId}/invoices/${i.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="w-0 min-w-0 flex-1">
                  <p className="text-sm font-medium first-letter:uppercase">{monthLabel(i.periodMonth)}</p>
                  <p className="text-xs text-muted">{t("invoiceLine", { number: i.number, date: dateBr(i.dueDate) })}</p>
                </div>
                <div className="grid justify-items-end gap-1">
                  <span className="font-semibold">{brl(i.status === "paid" || i.status === "cancelled" ? i.totalCents : invoiceBalanceCents(i))}</span>
                  <Badge tone={INVOICE_STATUS[i.status].tone}>{INVOICE_STATUS[i.status].label}</Badge>
                </div>
              </Link>
            ))}
          </Card>
        </section>
      ) : null}

      {customer.userId ? null : (
        <InviteLink token={customer.inviteToken} customerName={customer.displayName} storeName={store.name} phoneE164={customer.phoneE164} />
      )}

      {customer.notes ? <p className="rounded-xl border border-border px-3 py-2 text-sm text-muted">{customer.notes}</p> : null}

      <section className="grid gap-3">
        <h2 className="font-semibold">{t("history")}</h2>
        {orders.length === HISTORY_LIMIT ? (
          <p className="text-xs text-muted">{t("showingLatest", { count: HISTORY_LIMIT })}</p>
        ) : null}
        {orders.length === 0 ? (
          <EmptyState title={t("noPurchases")} />
        ) : (
          [...byMonth].map(([month, list]) => {
            const total = list.filter((o) => o.status === "confirmed").reduce((a, o) => a + o.totalCents, 0);
            return (
              <div key={month} className="grid gap-1">
                <div className="flex justify-between text-sm">
                  <span className="font-medium first-letter:uppercase">{monthLabel(month)}</span>
                  <span className="text-muted">{brl(total)}</span>
                </div>
                <Card className="divide-y divide-border p-0">
                  {list.map((o) => (
                    <OrderRow key={o.id} order={o} showCustomer={false} />
                  ))}
                </Card>
              </div>
            );
          })
        )}
      </section>
      <DeleteCustomer storeId={storeId} customerId={customer.id} name={customer.displayName} />
    </div>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/customers/[customerId]">) {
  const { storeId, customerId } = await params;
  const [edit, t] = await Promise.all([searchParams.then((s) => Boolean(s.edit)), getTranslations("customers")]);
  return (
    <div className="grid gap-5">
      <BackLink href={edit ? `/s/${storeId}/customers/${customerId}` : `/s/${storeId}/customers`}>{edit ? t("back") : t("title")}</BackLink>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Detail storeId={storeId} customerId={customerId} edit={edit} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/customers/[customerId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
