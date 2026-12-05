import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale, requestLocale }) => {
  // an explicit locale wins; then the [locale] root segment, which keeps pages static. Root params are
  // not available inside Server Actions (Next throws there): use the locale the middleware resolved.
  const candidate = locale ?? (await fromRootParams()) ?? (await requestLocale);
  const resolved = hasLocale(routing.locales, candidate) ? candidate : routing.defaultLocale;
  return {
    locale: resolved,
    messages: (await import(`../../messages/${resolved}.json`)).default,
    timeZone: "America/Sao_Paulo",
  };
});

async function fromRootParams(): Promise<string | undefined> {
  try {
    return await rootLocale();
  } catch {
    return undefined;
  }
}
