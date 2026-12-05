import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { DateTime } from "@freguesia/core";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { CashChart, CashLegend, type CashChartPoint } from "@/components/reports/cash-chart";
import { BackLink } from "@/components/ui/back-link";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { MonthNav } from "@/components/ui/month-nav";
import { brl } from "@/lib/format";
import { MONTH_RE, shiftMonth } from "@/lib/invoice";
import { requireStore } from "@/server/auth";

export const generateMetadata = metaTitle("reports", "title");

const CHART_MONTHS = 6;

function Tile({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "danger" }) {
  return (
    <Card className="p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={`whitespace-nowrap text-lg font-semibold tabular-nums ${tone === "danger" ? "text-danger" : ""}`}>{value}</p>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}

async function Reports({ storeId, month }: { storeId: string; month: string }) {
  const { ctx } = await requireStore(storeId);
  const [months, top, receivables, t, { monthLabel, monthShort, salesCount }] = await Promise.all([
    ctx.reports.monthly(storeId, shiftMonth(month, -(CHART_MONTHS - 1)), CHART_MONTHS),
    ctx.reports.topProducts(storeId, month, 5),
    ctx.reports.receivables(storeId),
    getTranslations("reports"),
    getLabels(),
  ]);
  const current = months.find((m) => m.month === month) ?? { salesCount: 0, salesCents: 0, cashInCents: 0, cashOutCents: 0 };
  const result = current.cashInCents - current.cashOutCents;
  const points: CashChartPoint[] = months.map((m) => ({
    month: m.month,
    short: monthShort(m.month),
    label: monthLabel(m.month),
    inCents: m.cashInCents,
    outCents: m.cashOutCents,
  }));
  const hasCash = months.some((m) => m.cashInCents > 0 || m.cashOutCents > 0);
  const topMax = Math.max(1, ...top.map((p) => p.totalCents));

  return (
    <>
      <section className="grid grid-cols-2 gap-2" aria-label={t("monthSummary")}>
        <Tile label={t("sold")} value={brl(current.salesCents)} hint={salesCount(current.salesCount)} />
        <Tile label={t("cashResult")} value={brl(result)} hint={t("inMinusOut")} tone={result < 0 ? "danger" : undefined} />
        <Tile label={t("cashIn")} value={brl(current.cashInCents)} />
        <Tile label={t("cashOut")} value={brl(current.cashOutCents)} />
      </section>

      <Link href={`/s/${storeId}/invoices`} className="block">
        <Card className="flex items-center justify-between gap-3 hover:bg-brand-soft/50">
          <div>
            <p className="text-xs text-muted">{t("receivableNow")}</p>
            <p className="text-lg font-semibold tabular-nums">{brl(receivables.openCents)}</p>
            <p className={`text-xs ${receivables.overdueCount > 0 ? "font-medium text-danger" : "text-muted"}`}>
              {receivables.overdueCount > 0
                ? t("overdueIn", { amount: brl(receivables.overdueCents), count: receivables.overdueCount })
                : receivables.openCount > 0
                  ? t("nothingOverdue")
                  : t("noOpenInvoices")}
            </p>
          </div>
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </Card>
      </Link>

      <Card className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">{t("inAndOut")}</h2>
          <span className="text-xs text-muted">{t("lastMonths", { count: CHART_MONTHS })}</span>
        </div>
        {hasCash ? (
          <>
            <CashLegend />
            <CashChart data={points} />
          </>
        ) : (
          <p className="text-sm text-muted">{t("chartEmpty")}</p>
        )}
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full text-right text-xs tabular-nums">
            <caption className="sr-only">{t("resultByMonth")}</caption>
            <thead className="text-muted">
              <tr>
                <th scope="col" className="px-1 py-1 text-left font-normal">{t("month")}</th>
                <th scope="col" className="px-1 py-1 font-normal">{t("soldShort")}</th>
                <th scope="col" className="px-1 py-1 font-normal">{t("in")}</th>
                <th scope="col" className="px-1 py-1 font-normal">{t("out")}</th>
                <th scope="col" className="px-1 py-1 font-normal">{t("result")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[...months].reverse().map((m) => {
                const r = m.cashInCents - m.cashOutCents;
                return (
                  <tr key={m.month} className={m.month === month ? "font-semibold" : ""}>
                    <th scope="row" className="px-1 py-1.5 text-left font-[inherit] capitalize">
                      {monthShort(m.month)}/{m.month.slice(2, 4)}
                    </th>
                    <td className="whitespace-nowrap px-1 py-1.5">{brl(m.salesCents)}</td>
                    <td className="whitespace-nowrap px-1 py-1.5">{brl(m.cashInCents)}</td>
                    <td className="whitespace-nowrap px-1 py-1.5">{brl(m.cashOutCents)}</td>
                    <td className={`whitespace-nowrap px-1 py-1.5 ${r < 0 ? "text-danger" : ""}`}>{brl(r)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <section className="grid gap-2">
        <div>
          <h2 className="font-semibold">{t("topProducts")}</h2>
          <p className="text-xs text-muted">{t("topProductsHint")}</p>
        </div>
        {top.length === 0 ? (
          <EmptyState title={t("noSales")} />
        ) : (
          <Card className="grid gap-3">
            {top.map((p) => (
              <div key={p.productId} className="grid gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{p.productName}</span>
                  <span className="shrink-0 tabular-nums">
                    {brl(p.totalCents)} <span className="text-xs text-muted">· {t("units", { count: p.quantity })}</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-foreground/5" aria-hidden>
                  <div className="h-2 rounded-full bg-series-1" style={{ width: `${Math.max(2, (p.totalCents / topMax) * 100)}%` }} />
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </>
  );
}

const EXPORTS = ["sales", "invoices", "cash"] as const;

async function Exports({ storeId, month }: { storeId: string; month: string }) {
  const [t, { monthLabel }] = await Promise.all([getTranslations("reports"), getLabels()]);
  return (
    <section className="grid gap-2">
      <div>
        <h2 className="font-semibold">{t("downloadTitle")}</h2>
        <p className="text-sm text-muted">{t("downloadText", { month: monthLabel(month) })}</p>
      </div>
      <Card className="divide-y divide-border p-0">
        {EXPORTS.map((kind) => (
          <a
            key={kind}
            href={`/s/${storeId}/reports/export?kind=${kind}&month=${month}`}
            download
            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50"
          >
            <div>
              <p className="font-medium">{t(`export.${kind}.title`)}</p>
              <p className="text-sm text-muted">{t(`export.${kind}.text`)}</p>
            </div>
            <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" />
            </svg>
          </a>
        ))}
      </Card>
    </section>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/reports">) {
  const { storeId } = await params;
  // read the request data first: DateTime.now() below must run at request time
  const raw = (await searchParams).month;
  const [t, tm] = await Promise.all([getTranslations("reports"), getTranslations("more")]);
  const now = DateTime.now().competenceMonth();
  const month = typeof raw === "string" && MONTH_RE.test(raw) && raw <= now ? raw : now;
  return (
    <div className="grid gap-4">
      <BackLink href={`/s/${storeId}/more`}>{tm("title")}</BackLink>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <MonthNav month={month} max={now} />
      <Suspense key={month} fallback={<div className="h-[36rem] animate-pulse rounded-2xl bg-foreground/5" />}>
        <Reports storeId={storeId} month={month} />
      </Suspense>
      <Exports storeId={storeId} month={month} />
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/reports">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
