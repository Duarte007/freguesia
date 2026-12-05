import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { DateTime } from "@freguesia/core";
import { Suspense } from "react";
import { OrderRow } from "@/components/store/order-row";
import { LinkButton } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { BackLink } from "@/components/ui/back-link";
import { MonthNav } from "@/components/ui/month-nav";
import { brl } from "@/lib/format";
import { MONTH_RE } from "@/lib/invoice";
import { requireStore } from "@/server/auth";
import { CancelOrder } from "./cancel-order";

export const generateMetadata = metaTitle("sales", "title");

const LIST_LIMIT = 500;

async function Sales({ storeId, month }: { storeId: string; month: string }) {
  const { ctx } = await requireStore(storeId);
  const start = DateTime.parse(`${month}-01`).startOfMonth();
  const end = start.addMonths(1);
  const [orders, summary, t] = await Promise.all([
    ctx.sales.list({ storeId, salesOnly: true, from: start.toISO(), to: end.toISO(), limit: LIST_LIMIT }),
    ctx.sales.summary(storeId, start.toISO(), end.toISO()),
    getTranslations("sales"),
  ]);
  if (orders.length === 0)
    return (
      <EmptyState title={t("noSales")} action={<LinkButton href={`/s/${storeId}/sell`}>{t("recordSale")}</LinkButton>} />
    );
  const byDay = new Map<string, typeof orders>();
  for (const o of orders) {
    const k = DateTime.parse(o.orderedAt).toDateString();
    byDay.set(k, [...(byDay.get(k) ?? []), o]);
  }
  return (
    <div className="grid gap-4">
      <Card className="grid grid-cols-2 gap-2 bg-brand-soft">
        <div>
          <p className="text-sm text-muted">{t("monthTotal")}</p>
          <p className="text-2xl font-semibold">{brl(summary.totalCents)}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted">{t("title")}</p>
          <p className="text-2xl font-semibold">{summary.confirmedOrders}</p>
        </div>
      </Card>
      {orders.length === LIST_LIMIT ? (
        <p className="text-center text-xs text-muted">{t("showingLatest", { count: LIST_LIMIT })}</p>
      ) : null}
      {[...byDay].map(([day, list]) => (
        <section key={day} className="grid gap-1">
          <div className="flex justify-between text-sm">
            <span className="font-medium">{DateTime.parse(day).format("DD/MM/YYYY")}</span>
            <span className="text-muted">{brl(list.filter((o) => o.status === "confirmed").reduce((a, o) => a + o.totalCents, 0))}</span>
          </div>
          <Card className="divide-y divide-border p-0">
            {list.map((o) => (
              <div key={o.id}>
                <OrderRow order={o} />
                {o.status === "confirmed" && !o.invoiceId ? (
                  <div className="flex justify-end px-4 pb-2">
                    <CancelOrder storeId={storeId} orderId={o.id} label={`${o.customerName}, ${brl(o.totalCents)}`} />
                  </div>
                ) : null}
              </div>
            ))}
          </Card>
        </section>
      ))}
    </div>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/sales">) {
  const { storeId } = await params;
  // read the request data first: DateTime.now() below must run at request time
  const raw = (await searchParams).month;
  const [t, tm] = await Promise.all([getTranslations("sales"), getTranslations("more")]);
  const month = typeof raw === "string" && MONTH_RE.test(raw) ? raw : DateTime.now().competenceMonth();
  return (
    <div className="grid gap-4">
      <BackLink href={`/s/${storeId}/more`}>{tm("title")}</BackLink>
      <PageHeader title={t("title")} />
      <MonthNav month={month} max={DateTime.now().competenceMonth()} />
      <Suspense key={month} fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Sales storeId={storeId} month={month} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/sales">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
