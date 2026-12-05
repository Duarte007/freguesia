/** "2026-12" -> "2026-11" (delta = -1) */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
