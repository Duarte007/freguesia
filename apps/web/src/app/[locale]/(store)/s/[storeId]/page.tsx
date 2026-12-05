import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { DateTime, isPixReady } from "@freguesia/core";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { LinkButton } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { OrderRow } from "@/components/store/order-row";
import { brl } from "@/lib/format";
import { requireStore } from "@/server/auth";

export const generateMetadata = metaTitle("dashboard", "title");

async function Dashboard({ storeId }: { storeId: string }) {
  const { ctx, store } = await requireStore(storeId);
  const now = DateTime.now();
  const [recent, month, today, balances, customers, products, pendingOrders, t, { salesCount }] = await Promise.all([
    ctx.sales.list({ storeId, salesOnly: true, limit: 5 }),
    ctx.sales.summary(storeId, now.startOfMonth().toISO(), now.addMonths(1).startOfMonth().toISO()),
    ctx.sales.summary(storeId, now.startOfDay().toISO(), now.addDays(1).startOfDay().toISO()),
    ctx.customers.balances(storeId),
    ctx.customers.list(storeId),
    ctx.catalog.listProducts(storeId),
    ctx.sales.countPending(storeId),
    getTranslations("dashboard"),
    getLabels(),
  ]);
  const owedOf = (b: (typeof balances)[number]) => b.unbilledCents + b.invoicedOpenCents;
  const owed = balances.reduce((a, b) => a + owedOf(b), 0);
  const overdue = balances.reduce((a, b) => a + b.overdueInvoices, 0);
  const names = new Map(customers.map((c) => [c.id, c.displayName]));
  const topDebtors = [...balances].filter((b) => owedOf(b) > 0).sort((a, b) => owedOf(b) - owedOf(a)).slice(0, 5);

  const needsSetup = products.length === 0 || customers.length === 0;

  return (
    <div className="grid gap-5">
      <section className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="text-xs text-muted">{t("today")}</p>
          <p className="whitespace-nowrap text-base font-semibold tracking-tight">{brl(today.totalCents)}</p>
          <p className="text-xs text-muted">{salesCount(today.confirmedOrders)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">{t("thisMonth")}</p>
          <p className="whitespace-nowrap text-base font-semibold tracking-tight">{brl(month.totalCents)}</p>
          <p className="text-xs text-muted">{salesCount(month.confirmedOrders)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">{t("receivable")}</p>
          <p className="whitespace-nowrap text-base font-semibold tracking-tight text-brand">{brl(owed)}</p>
          <p className={`text-xs ${overdue ? "text-danger" : "text-muted"}`}>
            {overdue ? t("overdueInvoices", { count: overdue }) : t("creditPlusInvoices")}
          </p>
        </Card>
      </section>

      {!isPixReady(store) ? (
        <Link
          href={`/s/${storeId}/settings#pix`}
          className="grid gap-1 rounded-2xl border border-amber-300 bg-amber-100 px-4 py-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-50"
          data-testid="pix-missing-banner"
        >
          <span className="font-medium">{t("pixMissingTitle")}</span>
          <span className="text-sm">{t("pixMissingText")}</span>
          <span className="text-sm font-medium underline">{t("pixMissingAction")}</span>
        </Link>
      ) : null}

      {needsSetup ? (
        <Card className="grid gap-3 bg-brand-soft">
          <p className="font-medium">{t("setupTitle", { name: store.name })}</p>
          <ol className="grid gap-2 text-sm">
            <li className={products.length ? "text-muted line-through" : ""}>
              1. <Link className="underline" href={`/s/${storeId}/menu/new`}>{t("setupProducts")}</Link> {t("setupProductsSuffix")}
            </li>
            <li className={customers.length ? "text-muted line-through" : ""}>
              2. <Link className="underline" href={`/s/${storeId}/customers/new`}>{t("setupCustomers")}</Link>
            </li>
            <li>3. {t("setupFirstSale")}</li>
          </ol>
        </Card>
      ) : null}

      {pendingOrders > 0 ? (
        <Link
          href={`/s/${storeId}/orders`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3"
        >
          <span className="font-medium">
            {t("pendingOrders", { count: pendingOrders })}
          </span>
          <span className="text-sm font-medium text-brand">{t("see")}</span>
        </Link>
      ) : null}

      <LinkButton href={`/s/${storeId}/sell`} size="lg">
        + {t("newSale")}
      </LinkButton>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t("topDebtors")}</h2>
          <Link href={`/s/${storeId}/customers`} className="text-sm text-brand">
            {t("seeCustomers")}
          </Link>
        </div>
        {topDebtors.length === 0 ? (
          <p className="text-sm text-muted">{t("noDebtors")}</p>
        ) : (
          <Card className="divide-y divide-border p-0">
            {topDebtors.map((b) => (
              <Link key={b.storeCustomerId} href={`/s/${storeId}/customers/${b.storeCustomerId}`} className="flex items-center justify-between px-4 py-3">
                <span>{names.get(b.storeCustomerId)}</span>
                <span className="font-medium">{brl(owedOf(b))}</span>
              </Link>
            ))}
          </Card>
        )}
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t("latestSales")}</h2>
          <Link href={`/s/${storeId}/sales`} className="text-sm text-brand">
            {t("seeAll")}
          </Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState title={t("noSalesYet")} />
        ) : (
          <Card className="divide-y divide-border p-0">
            {recent.map((o) => (
              <OrderRow key={o.id} order={o} />
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

async function PageBody({ params }: PageProps<"/[locale]/s/[storeId]">) {
  const { storeId } = await params;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <Dashboard storeId={storeId} />
    </Suspense>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
