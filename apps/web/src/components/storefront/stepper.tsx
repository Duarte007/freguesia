"use client";
import { useTranslations } from "next-intl";

/** − 2 + control (44 px targets). */
export function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const t = useTranslations("storefront");
  const btn =
    "grid size-11 place-items-center rounded-full text-xl font-medium text-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-40";
  return (
    <div className="flex items-center rounded-full border border-border bg-surface" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= 0} aria-label={t("removeOne", { item: label })}>
        −
      </button>
      <span className="w-6 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= 99} aria-label={t("addOne", { item: label })}>
        +
      </button>
    </div>
  );
}
