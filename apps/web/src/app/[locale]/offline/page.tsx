import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("offline"))("metaTitle") };
}

/** Shown by the service worker when a page can't load offline. Static, so it can be precached. */
export default async function OfflinePage() {
  const t = await getTranslations("offline");
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm place-items-center px-6 text-center">
      <div className="grid gap-3">
        <svg viewBox="0 0 24 24" className="mx-auto size-12 text-muted" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.17-2.8M19 13a10 10 0 0 0-2.1-1.6M2 8.82a15 15 0 0 1 4.17-2.65M22 8.82A15 15 0 0 0 11.36 5M12 20h.01" />
        </svg>
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted">{t("body")}</p>
        {/* a full reload (not client navigation) is what retries the network */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="mx-auto mt-2 inline-flex h-11 items-center rounded-xl bg-brand px-4 text-sm font-medium text-brand-foreground">
          {t("retry")}
        </a>
      </div>
    </main>
  );
}
