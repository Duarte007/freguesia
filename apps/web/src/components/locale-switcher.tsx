"use client";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { saveLocaleAction } from "./locale-actions";

/** "EN" / "PT" toggle: switches the URL prefix and remembers the choice (cookie, and the profile when signed in). */
export function LocaleSwitcher({ className = "" }: { className?: string }) {
  const t = useTranslations("locale");
  const locale = useLocale();
  const pathname = usePathname();
  const [, start] = useTransition();
  const other = locale === "en" ? "pt" : "en";
  return (
    <Link
      href={pathname}
      locale={other}
      hrefLang={other === "en" ? "en" : "pt-BR"}
      aria-label={t("switchTo")}
      title={t("switchTo")}
      onClick={() => start(() => saveLocaleAction(other))}
      className={`rounded-lg px-2 py-1 text-sm font-semibold text-muted hover:bg-brand-soft hover:text-brand ${className}`}
    >
      {other.toUpperCase()}
    </Link>
  );
}
