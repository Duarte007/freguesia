import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { DateTime } from "@freguesia/core";
import { Suspense } from "react";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl, dateBr } from "@/lib/format";
import { BackLink } from "@/components/ui/back-link";
import { MonthNav } from "@/components/ui/month-nav";
import { MONTH_RE, shiftMonth } from "@/lib/invoice";
import { requireStore } from "@/server/auth";
import { AddCashEntry, RemoveCashEntry } from "./cash-forms";

export const generateMetadata = metaTitle("cash", "title");

/** Automatic entries are stored as "Fatura nº 7" by the database; show them in the reader's language. */
function describe(description: string | null, t: (key: string, values: Record<string, string>) => string): string | null {
  const m = description?.match(/^Fatura nº (\d+)(.*)$/);
  return m ? `${t("invoiceEntry", { number: m[1]! })}${m[2]}` : description;
}

async function Cash({ storeId, monthParam }: { storeId: string; monthParam: string | null }) {
  const { ctx } = await requireStore(storeId);
  const month = monthParam ?? DateTime.now().competenceMonth();
  const from = `${month}-01`;
  const to = `${shiftMonth(month, 1)}-01`;
  const [entries, summary, t, tm, { CASH_CATEGORY }] = await Promise.all([
    ctx.cash.list(storeId, from, to),
    ctx.cash.summary(storeId, from, to),
    getTranslations("cash"),
    getTranslations("more"),
    getLabels(),
  ]);
  const current = DateTime.now().competenceMonth();
  const result = summary.inCents - summary.outCents;

  return (
    <div className="grid gap-5">
      <BackLink href={`/s/${storeId}/more`}>{tm("title")}</BackLink>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <MonthNav month={month} max={current} />

      <section className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="text-xs text-muted">{t("income")}</p>
          <p className="whitespace-nowrap text-base font-semibold text-success">{brl(summary.inCents)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">{t("expenses")}</p>
          <p className="whitespace-nowrap text-base font-semibold text-danger">{brl(summary.outCents)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted">{t("result")}</p>
          <p className={`whitespace-nowrap text-base font-semibold ${result < 0 ? "text-danger" : ""}`}>{brl(result)}</p>
        </Card>
      </section>

      <AddCashEntry storeId={storeId} today={DateTime.now().toDateString()} />

      <section className="grid gap-2">
        <h2 className="font-semibold">{t("entries")}</h2>
        {entries.length === 0 ? (
          <EmptyState title={t("noEntries")}>{t("noEntriesText")}</EmptyState>
        ) : (
          <Card className="divide-y divide-border p-0">
            {entries.map((e) => (
              <div key={e.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="w-0 min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{describe(e.description, t) || CASH_CATEGORY[e.category]}</p>
                  <p className="text-xs text-muted">
                    {dateBr(e.occurredOn)} · {CASH_CATEGORY[e.category]}
                    {e.paymentId ? ` · ${t("automatic")}` : ""}
                  </p>
                </div>
                <div className="grid justify-items-end gap-1">
                  <span className={`font-semibold ${e.kind === "in" ? "text-success" : "text-danger"}`}>
                    {e.kind === "in" ? `+${brl(e.amountCents)}` : brl(-e.amountCents)}
                  </span>
                  {e.paymentId ? null : <RemoveCashEntry storeId={storeId} entryId={e.id} />}
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/cash">) {
  const { storeId } = await params;
  const m = (await searchParams).month;
  const monthParam = typeof m === "string" && MONTH_RE.test(m) ? m : null;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <Cash storeId={storeId} monthParam={monthParam} />
    </Suspense>
  );
}

export default function Page(props: PageProps<"/[locale]/s/[storeId]/cash">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
