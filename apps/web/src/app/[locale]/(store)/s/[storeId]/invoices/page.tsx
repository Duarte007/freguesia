import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { DateTime, isPixReady, invoiceBalanceCents, type InvoiceStatus } from "@freguesia/core";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl, dateBr } from "@/lib/format";
import { shiftMonth } from "@/lib/invoice";
import { requireStore } from "@/server/auth";
import { CloseMonth } from "./close-month";
import { ruleLabel, verdictBadge } from "@/components/store/receipt-check";

export const generateMetadata = metaTitle("invoices", "title");

const FILTERS: { key: "open" | "reported" | "paid" | "all"; statuses?: InvoiceStatus[] }[] = [
  { key: "open", statuses: ["open", "payment_reported", "partially_paid", "overdue"] },
  { key: "reported", statuses: ["payment_reported"] },
  { key: "paid", statuses: ["paid"] },
  { key: "all" },
];

async function Invoices({ storeId, filterKey }: { storeId: string; filterKey: string }) {
  const { ctx, store } = await requireStore(storeId);
  const filter = FILTERS.find((f) => f.key === filterKey) ?? FILTERS[0];
  const [invoices, queue, balances, t, tr, { INVOICE_STATUS, monthLabel }] = await Promise.all([
    ctx.invoices.list({ storeId, statuses: filter.statuses }),
    ctx.invoices.reviewQueue(storeId),
    ctx.customers.balances(storeId),
    getTranslations("invoices"),
    getTranslations("receipt"),
    getLabels(),
  ]);
  const reported = queue.length;
  const toReceive = balances.reduce((a, b) => a + b.invoicedOpenCents, 0);
  const withOpenSales = balances.filter((b) => b.unbilledOrders > 0).length;

  // Usually the owner closes last month in the first days of the next one.
  const now = DateTime.now();
  const current = now.competenceMonth();
  const defaultMonth = Number(now.format("D")) <= 15 ? shiftMonth(current, -1) : current;
  const months = [0, -1, -2, -3].map((d) => shiftMonth(current, d)).map((m) => ({ value: m, label: monthLabel(m) }));

  return (
    <div className="grid gap-5">
      <PageHeader title={t("title")} subtitle={t("toReceive", { amount: brl(toReceive) })} />

      {reported > 0 && filter.key !== "reported" ? (
        <Link href={`?status=reported`} className="rounded-2xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
          {t("reportedWaiting", { count: reported })} →
        </Link>
      ) : null}

      <CloseMonth storeId={storeId} months={months} defaultMonth={defaultMonth} customersWithOpenSales={withOpenSales} pixReady={isPixReady(store)} />

      <nav className="scroll-row flex gap-2 overflow-x-auto" aria-label={t("filter")}>
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={`?status=${f.key}`}
            aria-current={f.key === filter.key ? "page" : undefined}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm ${f.key === filter.key ? "border-brand bg-brand text-brand-foreground" : "border-border"}`}
          >
            {t(`filters.${f.key}`)}
          </Link>
        ))}
      </nav>

      {filter.key === "reported" ? (
        queue.length === 0 ? (
          <EmptyState title={t("nothingToCheck")}>{t("nothingToCheckText")}</EmptyState>
        ) : (
          <section className="grid gap-2">
            <p className="text-sm text-muted">{t("queueHint")}</p>
            <Card className="divide-y divide-border p-0">
              {queue.map(({ payment: p, invoiceNumber, customerName }) => {
                const badge = verdictBadge(p.validation, tr);
                const failed = p.validation?.rules.filter((r) => r.outcome === "fail") ?? [];
                return (
                  <Link key={p.id} href={`/s/${storeId}/invoices/${p.invoiceId}`} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="w-0 min-w-0 flex-1">
                      <p className="truncate font-medium">{customerName}</p>
                      <p className="text-xs text-muted">
                        {t("queueLine", { number: invoiceNumber, date: dateBr(p.paidOn) })}
                      </p>
                      {failed.length > 0 ? <p className="mt-0.5 truncate text-xs text-muted">{failed.map((r) => ruleLabel(r, tr)).join(" · ")}</p> : null}
                    </div>
                    <div className="grid justify-items-end gap-1">
                      <span className="font-semibold">{brl(p.amountCents)}</span>
                      {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : <Badge tone="neutral">{t("noReceipt")}</Badge>}
                    </div>
                  </Link>
                );
              })}
            </Card>
          </section>
        )
      ) : invoices.length === 0 ? (
        <EmptyState title={t("noInvoices")}>{t("noInvoicesText")}</EmptyState>
      ) : (
        <Card className="divide-y divide-border p-0">
          {invoices.map((i) => {
            const st = INVOICE_STATUS[i.status];
            const balance = invoiceBalanceCents(i);
            return (
              <Link key={i.id} href={`/s/${storeId}/invoices/${i.id}`} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="w-0 min-w-0 flex-1">
                  <p className="truncate font-medium">{i.customerName}</p>
                  <p className="text-xs text-muted">
                    {t("invoiceLine", { number: i.number, month: monthLabel(i.periodMonth), date: dateBr(i.dueDate) })}
                  </p>
                </div>
                <div className="grid justify-items-end gap-1">
                  <span className="font-semibold">{brl(i.status === "paid" || i.status === "cancelled" ? i.totalCents : balance)}</span>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
              </Link>
            );
          })}
        </Card>
      )}
    </div>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/invoices">) {
  const { storeId } = await params;
  const status = (await searchParams).status;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <Invoices storeId={storeId} filterKey={typeof status === "string" ? status : "open"} />
    </Suspense>
  );
}

export default function Page(props: PageProps<"/[locale]/s/[storeId]/invoices">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
