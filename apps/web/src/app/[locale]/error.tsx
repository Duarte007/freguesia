"use client";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link } from "@/i18n/navigation";

/** Friendly fallback when a page fails to render, with a retry that keeps the user where they are. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errorPage");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">Freguesia</p>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-muted">{t("body")}</p>
      {error.digest ? <p className="text-xs text-muted">{t("code", { code: error.digest })}</p> : null}
      <div className="mt-2 flex justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="flex h-11 items-center rounded-xl bg-brand px-5 font-medium text-brand-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {t("retry")}
        </button>
        <Link href="/" className="flex h-11 items-center rounded-xl border border-border px-5 font-medium">
          {t("home")}
        </Link>
      </div>
    </main>
  );
}
