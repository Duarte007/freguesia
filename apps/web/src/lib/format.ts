import { DateTime, Money, formatPhoneBr } from "@freguesia/core";

export const brl = (cents: number) => Money.fromCents(cents).format();
export const dateBr = (iso: string, pattern = "DD/MM/YYYY") => DateTime.parse(iso).format(pattern);
export const dateTimeBr = (iso: string) => DateTime.parse(iso).format("DD/MM/YYYY HH:mm");
export const phoneBr = formatPhoneBr;

/** "12,50" | "12.5" | "" -> cents (null if empty). Throws DomainError when invalid. */
export function parseMoneyInput(text: string | null | undefined): number | null {
  if (!text || !text.trim()) return null;
  return Money.parse(text).cents;
}

export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

/** "1 venda", "3 vendas". */
export const salesCount = (n: number) => `${n} ${n === 1 ? "venda" : "vendas"}`;
