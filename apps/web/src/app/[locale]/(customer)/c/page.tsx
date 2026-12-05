import { UserButton } from "@clerk/nextjs";
import { invoiceBalanceCents } from "@freguesia/core";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { MyStoreLink } from "@/components/customer/my-store-link";
import { Suspense } from "react";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { brl, dateBr, dateTimeBr } from "@/lib/format";
import { getLabels } from "@/lib/labels-server";
import { requireArea } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("purchases"))("title") };
}

async function MyPurchases() {
  const ctx = await requireArea("customer");
  const [accounts, t, { INVOICE_STATUS, monthLabel }] = await Promise.all([ctx.customers.myAccounts(), getTranslations("purchases"), getLabels()]);
  if (accounts.length === 0)
    return (
      <EmptyState title={t("noStores")}>
        {t("noStoresHint")}
      </EmptyState>
    );
  const [data, invoiceBalances] = await Promise.all([
    Promise.all(
      accounts.map(async (account) => {
        const [orders, invoices] = await Promise.all([
          ctx.sales.list({ storeCustomerId: account.storeCustomerId, salesOnly: true, limit: 50 }),
          ctx.invoices.list({ storeCustomerId: account.storeCustomerId, limit: 6 }),
        ]);
        return { account, orders, invoices: invoices.filter((i) => i.status !== "cancelled") };
      }),
    ),
    ctx.invoices.myBalances(),
  ]);
  const invoiced = new Map(invoiceBalances.map((b) => [b.storeCustomerId, b.invoicedOpenCents]));
  const totalOwed = accounts.reduce((a, acc) => a + acc.unbilledCents + (invoiced.get(acc.storeCustomerId) ?? 0), 0);
  return (
    <div className="grid gap-5">
      <Card className="grid gap-1 bg-brand-soft">
        <p className="text-sm text-muted">{t("owed")}</p>
        <p className="text-3xl font-semibold">{brl(totalOwed)}</p>
        <p className="text-sm text-muted">{t("owedHint")}</p>
      </Card>
      {data.map(({ account, orders, invoices }) => (
        <section key={account.storeCustomerId} className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">{account.storeName}</h2>
            <span className="text-sm text-muted">{t("unbilled", { amount: brl(account.unbilledCents) })}</span>
          </div>
          {invoices.length > 0 ? (
            <Card className="divide-y divide-border p-0">
              {invoices.map((i) => {
                const st = INVOICE_STATUS[i.status];
                const open = i.status !== "paid";
                return (
                  <Link key={i.id} href={`/c/invoices/${i.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="w-0 min-w-0 flex-1">
                      <p className="text-sm font-medium">{t("invoiceOf", { month: monthLabel(i.periodMonth) })}</p>
                      <p className="text-xs text-muted">{t("due", { date: dateBr(i.dueDate) })}</p>
                    </div>
                    <div className="grid justify-items-end gap-1">
                      <span className="font-semibold">{brl(open ? invoiceBalanceCents(i) : i.totalCents)}</span>
                      <Badge tone={st.tone}>{open && i.status !== "payment_reported" ? t("statusPay", { status: st.label }) : st.label}</Badge>
                    </div>
                  </Link>
                );
              })}
            </Card>
          ) : null}
          {orders.length === 0 ? (
            <p className="text-sm text-muted">{t("noPurchases")}</p>
          ) : (
            <Card className="divide-y divide-border p-0">
              {orders.map((o) => (
                <div key={o.id} className={`flex items-start justify-between gap-3 px-4 py-3 ${o.status === "cancelled" ? "opacity-60" : ""}`}>
                  <div className="w-0 min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {o.items.map((i) => `${i.quantity}× ${i.productName}${i.variantName !== "Único" ? ` ${i.variantName}` : ""}`).join(", ")}
                    </p>
                    <p className="text-xs text-muted">
                      {dateTimeBr(o.orderedAt)}
                      {o.status === "cancelled" ? ` · ${t("cancelled")}` : ""}
                    </p>
                  </div>
                  <span className={`font-semibold ${o.status === "cancelled" ? "line-through" : ""}`}>{brl(o.totalCents)}</span>
                </div>
              ))}
            </Card>
          )}
        </section>
      ))}
    </div>
  );
}

export default async function Page() {
  const t = await getTranslations("purchases");
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <div className="flex items-center gap-2">
          <Suspense fallback={null}>
            <MyStoreLink />
          </Suspense>
          <Suspense fallback={<span className="size-7" />}>
            <UserButton />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <MyPurchases />
      </Suspense>
    </main>
  );
}
