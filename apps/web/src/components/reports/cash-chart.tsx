"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { brl } from "@/lib/format";

export interface CashChartPoint {
  month: string;
  /** Short axis label ("nov"). */
  short: string;
  /** Full label for the tooltip ("novembro de 2026"). */
  label: string;
  inCents: number;
  outCents: number;
}

const W = 360;
const H = 188;
const PAD = { top: 12, right: 4, bottom: 24, left: 58 };
const BAR_GAP = 2;

/** Axis label: "R$ 0", "R$ 800", "R$ 1,5 mil". */
function axisBrl(cents: number, thousands: (value: string) => string, tag: string): string {
  const reais = cents / 100;
  if (reais >= 1000) return thousands((reais / 1000).toLocaleString(tag, { maximumFractionDigits: 1 }));
  return `R$ ${Math.round(reais)}`;
}

/** Round max up to a step that gives 3 tidy gridlines. */
function niceMax(cents: number): number {
  if (cents <= 0) return 30000;
  const raw = cents / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  return step * 3;
}

/** Path for a bar with 4px rounded top corners, anchored to the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** Money in vs money out per month (grouped bars, one axis). The table under it has the same numbers. */
export function CashChart({ data }: { data: CashChartPoint[] }) {
  const tr = useTranslations("reports");
  const tag = useLocale() === "en" ? "en" : "pt-BR";
  const thousands = (value: string) => tr("axisThousands", { value });
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.flatMap((d) => [d.inCents, d.outCents])));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const colW = plotW / data.length;
  const barW = Math.min(18, (colW - 16) / 2);
  const y = (cents: number) => PAD.top + plotH - (cents / max) * plotH;
  const ticks = [0, max / 3, (2 * max) / 3, max];
  const point = active === null ? null : data[active];

  return (
    <div className="relative" onPointerLeave={() => setActive(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label={tr("chartLabel")}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? "stroke-muted/60" : "stroke-border"} strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[10px]">
              {axisBrl(t, thousands, tag)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = PAD.left + colW * i + colW / 2;
          const xIn = cx - barW - BAR_GAP / 2;
          const xOut = cx + BAR_GAP / 2;
          const dim = active !== null && active !== i;
          return (
            <g key={d.month} opacity={dim ? 0.45 : 1}>
              {active === i ? <rect x={PAD.left + colW * i} y={PAD.top} width={colW} height={plotH} className="fill-foreground/5" rx={6} /> : null}
              <path d={barPath(xIn, y(d.inCents), barW, y(0) - y(d.inCents))} className="fill-series-1" />
              <path d={barPath(xOut, y(d.outCents), barW, y(0) - y(d.outCents))} className="fill-series-2" />
              <text x={cx} y={H - 8} textAnchor="middle" className={`text-[11px] ${active === i ? "fill-foreground font-medium" : "fill-muted"}`}>
                {d.short}
              </text>
              {/* hit target: the whole month column, bigger than the bars */}
              <rect
                x={PAD.left + colW * i}
                y={0}
                width={colW}
                height={H}
                fill="transparent"
                tabIndex={0}
                aria-label={tr("barLabel", { month: d.label, in: brl(d.inCents), out: brl(d.outCents) })}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="cursor-pointer outline-none"
              />
            </g>
          );
        })}
      </svg>
      {point && active !== null ? (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 w-44 -translate-x-1/2 rounded-xl border border-border bg-surface p-2.5 text-xs shadow-lg"
          style={{ left: `clamp(5.5rem, ${((PAD.left + colW * active + colW / 2) / W) * 100}%, calc(100% - 5.5rem))` }}
        >
          <p className="mb-1 font-medium first-letter:uppercase">{point.label}</p>
          <p className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="size-2.5 rounded-sm bg-series-1" aria-hidden /> {tr("in")}
            </span>
            <span className="tabular-nums">{brl(point.inCents)}</span>
          </p>
          <p className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="size-2.5 rounded-sm bg-series-2" aria-hidden /> {tr("out")}
            </span>
            <span className="tabular-nums">{brl(point.outCents)}</span>
          </p>
          <p className="mt-1 flex justify-between gap-2 border-t border-border pt-1 font-medium">
            <span>{tr("result")}</span>
            <span className="tabular-nums">{brl(point.inCents - point.outCents)}</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function CashLegend() {
  const tr = useTranslations("reports");
  return (
    <div className="flex gap-4 text-xs text-muted">
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-series-1" aria-hidden /> {tr("in")}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm bg-series-2" aria-hidden /> {tr("out")}
      </span>
    </div>
  );
}
