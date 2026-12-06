import { DateTime } from "../../shared/date";

/** Cuisine tags a store can pick (ids stored in stores.cuisine_tags; labels are user-facing). */
export const CUISINES = [
  { id: "marmitas", label: "Marmitas" },
  { id: "lanches", label: "Lanches" },
  { id: "salgados", label: "Salgados" },
  { id: "doces", label: "Doces e bolos" },
  { id: "saudavel", label: "Saudável" },
  { id: "vegetariano", label: "Vegetariano" },
  { id: "bebidas", label: "Bebidas" },
  { id: "padaria", label: "Padaria" },
  { id: "congelados", label: "Congelados" },
] as const;

export type CuisineId = (typeof CUISINES)[number]["id"];

export const isCuisine = (id: string): id is CuisineId => CUISINES.some((c) => c.id === id);

/** Brand colors offered in the settings (accent of the store page). */
export const BRAND_COLORS = ["#c2410c", "#b91c1c", "#be185d", "#7c3aed", "#1d4ed8", "#0f766e", "#15803d", "#a16207"] as const;

/**
 * Weekly opening hours: one time window on the chosen weekdays (0 = Sunday). A window that closes
 * before it opens runs past midnight.
 */
export interface OpeningHours {
  days: number[];
  open: string;
  close: string;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Reads the jsonb column; anything malformed counts as "no hours set". */
export function parseOpeningHours(value: unknown): OpeningHours | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.days) || typeof v.open !== "string" || typeof v.close !== "string") return null;
  const days = [...new Set(v.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  if (days.length === 0 || !TIME_RE.test(v.open) || !TIME_RE.test(v.close) || v.open === v.close) return null;
  return { days, open: v.open, close: v.close };
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Is the store open at `now` (São Paulo time)? */
export function isOpenAt(hours: OpeningHours, now: DateTime): boolean {
  const day = Number(now.format("d"));
  const t = minutes(now.format("HH:mm"));
  const open = minutes(hours.open);
  const close = minutes(hours.close);
  if (open < close) return hours.days.includes(day) && t >= open && t < close;
  // overnight: open today after `open`, or still open from yesterday before `close`
  const yesterday = (day + 6) % 7;
  return (hours.days.includes(day) && t >= open) || (hours.days.includes(yesterday) && t < close);
}

const DAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Seg a Sex, 11:00 às 14:00" / "Seg, Qua e Sex, 18:00 às 23:00" (user-facing). */
/** Words to describe opening hours in one language (the app passes its translations). */
export interface OpeningHoursWords {
  dayShort: readonly string[];
  everyDay: string;
  range: (from: string, to: string) => string;
  list: (items: string[], last: string) => string;
  hours: (days: string, open: string, close: string) => string;
}

export const PT_OPENING_HOURS_WORDS: OpeningHoursWords = {
  dayShort: DAY_SHORT,
  everyDay: "Todos os dias",
  range: (from, to) => `${from} a ${to}`,
  list: (items, last) => `${items.join(", ")} e ${last}`,
  hours: (days, open, close) => `${days}, ${open} às ${close}`,
};

export function describeOpeningHours(hours: OpeningHours, words: OpeningHoursWords = PT_OPENING_HOURS_WORDS): string {
  const d = hours.days;
  const day = (x: number) => words.dayShort[x] ?? String(x);
  let days: string;
  if (d.length === 7) days = words.everyDay;
  else {
    const consecutive = d.length >= 3 && d.every((x, i) => i === 0 || x === d[i - 1]! + 1);
    if (consecutive) days = words.range(day(d[0]!), day(d[d.length - 1]!));
    else if (d.length === 1) days = day(d[0]!);
    else days = words.list(d.slice(0, -1).map(day), day(d[d.length - 1]!));
  }
  return words.hours(days, hours.open, hours.close);
}

export const WEEKDAYS = DAY_SHORT.map((label, value) => ({ value, label }));

/** A public store as listed in the storefront (no private data). */
export interface StorefrontStore {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  brandColor: string | null;
  cuisineTags: string[];
  city: string | null;
  neighborhood: string | null;
  openingHours: OpeningHours | null;
  acceptsCustomerOrders: boolean;
  defaultDeliveryFeeCents: number;
  minPriceCents: number | null;
  isFavorite: boolean;
}

export interface StorefrontVariant {
  id: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
}

export interface StorefrontProduct {
  id: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  /** Public URL of the photo, null without a photo. */
  imageUrl: string | null;
  variants: StorefrontVariant[];
}

/** The public store page: the store plus its active menu. */
export interface StorefrontPage extends Omit<StorefrontStore, "minPriceCents"> {
  phone: string | null;
  isCustomer: boolean;
  isMember: boolean;
  categories: { id: string; name: string }[];
  products: StorefrontProduct[];
}

/** Groups the menu by category, in the store's order; products without a category go last. */
export function menuSections(
  page: Pick<StorefrontPage, "categories" | "products">,
  titles: { other: string; menu: string } = { other: "Outros", menu: "Cardápio" },
): { title: string; products: StorefrontProduct[] }[] {
  const sections = page.categories
    .map((c) => ({ title: c.name, products: page.products.filter((p) => p.categoryId === c.id) }))
    .filter((s) => s.products.length > 0);
  const known = new Set(page.categories.map((c) => c.id));
  const rest = page.products.filter((p) => !p.categoryId || !known.has(p.categoryId));
  if (rest.length > 0) sections.push({ title: sections.length > 0 ? titles.other : titles.menu, products: rest });
  return sections;
}
