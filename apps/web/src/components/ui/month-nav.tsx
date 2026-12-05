import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { shiftMonth } from "@/lib/invoice";
import { getLabels } from "@/lib/labels-server";

const chevron = (d: string) => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

/** Previous / next month switcher (`?month=YYYY-MM`); the next arrow stops at `max`. */
export async function MonthNav({ month, max }: { month: string; max: string }) {
  const [t, { monthLabel }] = await Promise.all([getTranslations("ui"), getLabels()]);
  return (
    <nav className="flex items-center justify-between rounded-2xl border border-border bg-surface px-2 py-1" aria-label={t("chooseMonth")}>
      <Link href={`?month=${shiftMonth(month, -1)}`} className="grid size-10 place-items-center rounded-xl text-brand hover:bg-brand-soft" aria-label={t("previousMonth")}>
        {chevron("M15 18l-6-6 6-6")}
      </Link>
      <span className="font-medium first-letter:uppercase">{monthLabel(month)}</span>
      {month < max ? (
        <Link href={`?month=${shiftMonth(month, 1)}`} className="grid size-10 place-items-center rounded-xl text-brand hover:bg-brand-soft" aria-label={t("nextMonth")}>
          {chevron("M9 18l6-6-6-6")}
        </Link>
      ) : (
        <span className="grid size-10 place-items-center text-muted/30" aria-hidden>
          {chevron("M9 18l6-6-6-6")}
        </span>
      )}
    </nav>
  );
}
