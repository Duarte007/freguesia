import { defineRouting } from "next-intl/routing";

/**
 * Portuguese is the default and keeps its URLs without a prefix (/c, /s/…): links already sent by
 * email, WhatsApp and installed apps keep working. English lives under /en.
 */
export const routing = defineRouting({
  locales: ["pt", "en"],
  defaultLocale: "pt",
  localePrefix: "as-needed",
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365 },
});

export type AppLocale = (typeof routing.locales)[number];

/** BCP 47 tag for formatting and <html lang>. */
export const LOCALE_TAG: Record<AppLocale, string> = { pt: "pt-BR", en: "en" };
