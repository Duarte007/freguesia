import { BRAND_COLORS } from "@freguesia/core";

/** Wrapper class whose brand tokens follow the store's chosen color (see StoreThemeStyle). */
export const STORE_THEME_CLASS = "store-theme";

/**
 * Re-points the brand tokens (`--brand`, `--brand-foreground`, `--brand-soft`) inside
 * `.store-theme` to the store's color, so buttons, links and highlights use it. In dark mode the
 * color is lightened so text in it stays readable on the dark surface. Renders nothing when the
 * store keeps the default color, or when the value isn't one of the offered colors.
 */
export function StoreThemeStyle({ color: saved }: { color: string | null | undefined }) {
  const color = saved?.toLowerCase();
  if (!color || !(BRAND_COLORS as readonly string[]).includes(color)) return null;
  const css =
    `.${STORE_THEME_CLASS}{--brand:${color};--brand-foreground:#ffffff;` +
    `--brand-soft:color-mix(in srgb,${color} 12%,var(--surface))}` +
    `@media (prefers-color-scheme: dark){.${STORE_THEME_CLASS}{` +
    `--brand:color-mix(in srgb,${color} 65%,#ffffff);--brand-foreground:#14110f;` +
    `--brand-soft:color-mix(in srgb,${color} 28%,var(--surface))}}`;
  return <style>{css}</style>;
}
