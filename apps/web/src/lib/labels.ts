import type { CashCategory, InvoiceStatus, OpeningHoursWords, OrderStatus, PaymentMethod, PaymentStatus } from "@freguesia/core";

type Tone = "neutral" | "success" | "danger" | "brand" | "warning";
/** A translator scoped to the "labels" namespace (server getTranslations or client useTranslations). */
type T = (key: string, values?: Record<string, string | number>) => string;

const INVOICE_TONE: Record<InvoiceStatus, Tone> = {
  open: "brand",
  payment_reported: "brand",
  partially_paid: "brand",
  paid: "success",
  overdue: "danger",
  cancelled: "neutral",
};
const PAYMENT_TONE: Record<PaymentStatus, Tone> = { reported: "brand", confirmed: "success", rejected: "danger" };
const ORDER_TONE: Record<OrderStatus, Tone> = { pending: "warning", confirmed: "success", rejected: "danger", cancelled: "neutral" };
const CASH_CATEGORIES: CashCategory[] = ["invoice", "sale", "other_income", "ingredients", "packaging", "gas", "delivery", "other_expense"];
const CUISINE_IDS = ["marmitas", "lanches", "salgados", "doces", "saudavel", "vegetariano", "bebidas", "padaria", "congelados"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

const withLabels = <K extends string>(tones: Record<K, Tone>, t: T, prefix: string) =>
  Object.fromEntries(Object.entries(tones).map(([k, tone]) => [k, { label: t(`${prefix}.${camel(k)}`), tone }])) as Record<
    K,
    { label: string; tone: Tone }
  >;

/** Status labels, categories and month names in the current language. */
export function buildLabels(t: T) {
  return {
    INVOICE_STATUS: withLabels(INVOICE_TONE, t, "invoiceStatus"),
    PAYMENT_STATUS: withLabels(PAYMENT_TONE, t, "paymentStatus"),
    ORDER_STATUS: withLabels(ORDER_TONE, t, "orderStatus"),
    PAYMENT_METHOD: { pix: "Pix", cash: t("paymentMethod.cash"), other: t("paymentMethod.other") } as Record<PaymentMethod, string>,
    CASH_CATEGORY: Object.fromEntries(CASH_CATEGORIES.map((c) => [c, t(`cashCategory.${camel(c)}`)])) as Record<CashCategory, string>,
    /** "2026-12" -> "dezembro de 2026" / "December 2026" */
    monthLabel: (month: string) => {
      const [y, m] = month.split("-");
      return t("monthYear", { month: t(`month.m${Number(m)}`), year: y ?? "" });
    },
    /** "2026-12" -> "dez" / "Dec" */
    monthShort: (month: string) => t(`monthShort.m${Number(month.slice(5))}`),
    ROLE: { customer: t("role.customer"), store_owner: t("role.storeOwner"), super_admin: t("role.superAdmin") } as Record<string, string>,
    cuisine: (id: string) => (CUISINE_IDS.includes(id) ? t(`cuisine.${id}`) : id),
    /** Short weekday names, Sunday first. */
    dayShort: DAYS.map((d) => t(`day.${d}`)),
    openingHoursWords: {
      dayShort: DAYS.map((d) => t(`day.${d}`)),
      everyDay: t("everyDay"),
      range: (from: string, to: string) => t("dayRange", { from, to }),
      list: (items: string[], last: string) => t("dayList", { items: items.join(", "), last }),
      hours: (days: string, open: string, close: string) => t("openingHours", { days, open, close }),
    } satisfies OpeningHoursWords,
    /** "1 venda", "3 vendas" */
    salesCount: (n: number) => t("salesCount", { count: n }),
  };
}
export type Labels = ReturnType<typeof buildLabels>;
