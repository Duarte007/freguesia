"use client";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { useSearch } from "@/lib/use-search";
import { routing } from "@/i18n/routing";
import { saveLocaleAction } from "./locale-actions";

/** Language choice on the Account page (also used for emails and push notices). */
export function LocalePicker() {
  const t = useTranslations("locale");
  const current = useLocale();
  const pathname = usePathname();
  // keep filters and the chosen month when switching
  const search = useSearch();
  const [, start] = useTransition();
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("language")}>
      {routing.locales.map((l) => (
        <Link
          key={l}
          href={pathname + search}
          locale={l}
          role="radio"
          aria-checked={l === current}
          onClick={() => start(() => saveLocaleAction(l))}
          className={`flex h-11 items-center justify-center rounded-xl border text-sm font-medium ${
            l === current ? "border-brand bg-brand-soft text-brand" : "border-border bg-surface hover:border-brand/40"
          }`}
        >
          {t(l)}
        </Link>
      ))}
    </div>
  );
}
