import { DateTime } from "@freguesia/core";
import Link from "next/link";
import { Suspense } from "react";
import { CashChart, CashLegend, type CashChartPoint } from "@/components/reports/cash-chart";
import { BackLink } from "@/components/ui/back-link";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { MonthNav } from "@/components/ui/month-nav";
import { brl, salesCount } from "@/lib/format";
import { MONTH_RE, monthLabel, shiftMonth } from "@/lib/invoice";
import { requireStore } from "@/server/auth";

export const metadata = { title: "Relatórios" };

const CHART_MONTHS = 6;
const SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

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
  const [months, top, receivables] = await Promise.all([
    ctx.reports.monthly(storeId, shiftMonth(month, -(CHART_MONTHS - 1)), CHART_MONTHS),
    ctx.reports.topProducts(storeId, month, 5),
    ctx.reports.receivables(storeId),
  ]);
  const current = months.find((m) => m.month === month) ?? { salesCount: 0, salesCents: 0, cashInCents: 0, cashOutCents: 0 };
  const result = current.cashInCents - current.cashOutCents;
  const points: CashChartPoint[] = months.map((m) => ({
    month: m.month,
    short: SHORT[Number(m.month.slice(5)) - 1] ?? m.month,
    label: monthLabel(m.month),
    inCents: m.cashInCents,
    outCents: m.cashOutCents,
  }));
  const hasCash = months.some((m) => m.cashInCents > 0 || m.cashOutCents > 0);
  const topMax = Math.max(1, ...top.map((t) => t.totalCents));

  return (
    <>
      <section className="grid grid-cols-2 gap-2" aria-label="Resumo do mês">
        <Tile label="Vendido (fiado e app)" value={brl(current.salesCents)} hint={salesCount(current.salesCount)} />
        <Tile label="Resultado do caixa" value={brl(result)} hint="entrou menos saiu" tone={result < 0 ? "danger" : undefined} />
        <Tile label="Entrou no caixa" value={brl(current.cashInCents)} />
        <Tile label="Saiu do caixa" value={brl(current.cashOutCents)} />
      </section>

      <Link href={`/s/${storeId}/invoices`} className="block">
        <Card className="flex items-center justify-between gap-3 hover:bg-brand-soft/50">
          <div>
            <p className="text-xs text-muted">A receber agora (faturas em aberto)</p>
            <p className="text-lg font-semibold tabular-nums">{brl(receivables.openCents)}</p>
            <p className={`text-xs ${receivables.overdueCount > 0 ? "font-medium text-danger" : "text-muted"}`}>
              {receivables.overdueCount > 0
                ? `${brl(receivables.overdueCents)} vencido em ${receivables.overdueCount} ${receivables.overdueCount === 1 ? "fatura" : "faturas"}`
                : receivables.openCount > 0
                  ? "Nada vencido"
                  : "Nenhuma fatura em aberto"}
            </p>
          </div>
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </Card>
      </Link>

      <Card className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Entradas e saídas</h2>
          <span className="text-xs text-muted">últimos {CHART_MONTHS} meses</span>
        </div>
        {hasCash ? (
          <>
            <CashLegend />
            <CashChart data={points} />
          </>
        ) : (
          <p className="text-sm text-muted">O gráfico aparece quando houver lançamentos no caixa. Pagamentos de faturas confirmados entram sozinhos.</p>
        )}
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full text-right text-xs tabular-nums">
            <caption className="sr-only">Resultado por mês</caption>
            <thead className="text-muted">
              <tr>
                <th scope="col" className="px-1 py-1 text-left font-normal">Mês</th>
                <th scope="col" className="px-1 py-1 font-normal">Vendido</th>
                <th scope="col" className="px-1 py-1 font-normal">Entrou</th>
                <th scope="col" className="px-1 py-1 font-normal">Saiu</th>
                <th scope="col" className="px-1 py-1 font-normal">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {[...months].reverse().map((m) => {
                const r = m.cashInCents - m.cashOutCents;
                return (
                  <tr key={m.month} className={m.month === month ? "font-semibold" : ""}>
                    <th scope="row" className="px-1 py-1.5 text-left font-[inherit] capitalize">
                      {SHORT[Number(m.month.slice(5)) - 1]}/{m.month.slice(2, 4)}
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
          <h2 className="font-semibold">Mais vendidos no mês</h2>
          <p className="text-xs text-muted">Valor dos itens antes de descontos e entrega.</p>
        </div>
        {top.length === 0 ? (
          <EmptyState title="Nenhuma venda neste mês" />
        ) : (
          <Card className="grid gap-3">
            {top.map((t) => (
              <div key={t.productId} className="grid gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{t.productName}</span>
                  <span className="shrink-0 tabular-nums">
                    {brl(t.totalCents)} <span className="text-xs text-muted">· {t.quantity} un.</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-foreground/5" aria-hidden>
                  <div className="h-2 rounded-full bg-series-1" style={{ width: `${Math.max(2, (t.totalCents / topMax) * 100)}%` }} />
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </>
  );
}

const EXPORTS = [
  { kind: "sales", title: "Vendas", text: "Uma linha por venda, com itens e descontos" },
  { kind: "invoices", title: "Faturas", text: "Faturas do mês, quanto foi pago e quanto falta" },
  { kind: "cash", title: "Caixa", text: "Entradas e despesas lançadas" },
] as const;

function Exports({ storeId, month }: { storeId: string; month: string }) {
  return (
    <section className="grid gap-2">
      <div>
        <h2 className="font-semibold">Baixar planilhas</h2>
        <p className="text-sm text-muted">Arquivos CSV de {monthLabel(month)}, que abrem no Excel ou no Google Planilhas.</p>
      </div>
      <Card className="divide-y divide-border p-0">
        {EXPORTS.map((e) => (
          <a
            key={e.kind}
            href={`/s/${storeId}/reports/export?kind=${e.kind}&month=${month}`}
            download
            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50"
          >
            <div>
              <p className="font-medium">{e.title}</p>
              <p className="text-sm text-muted">{e.text}</p>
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

async function PageBody({ params, searchParams }: PageProps<"/s/[storeId]/reports">) {
  const { storeId } = await params;
  const raw = (await searchParams).month;
  const now = DateTime.now().competenceMonth();
  const month = typeof raw === "string" && MONTH_RE.test(raw) && raw <= now ? raw : now;
  return (
    <div className="grid gap-4">
      <BackLink href={`/s/${storeId}/more`}>Mais</BackLink>
      <PageHeader title="Relatórios" subtitle="Quanto vendeu, recebeu e gastou." />
      <MonthNav month={month} max={now} />
      <Suspense key={month} fallback={<div className="h-[36rem] animate-pulse rounded-2xl bg-foreground/5" />}>
        <Reports storeId={storeId} month={month} />
      </Suspense>
      <Exports storeId={storeId} month={month} />
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/reports">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
