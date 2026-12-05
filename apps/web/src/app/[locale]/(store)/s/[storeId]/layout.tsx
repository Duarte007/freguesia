import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { StoreNav } from "@/components/store/store-nav";
import { requireStore } from "@/server/auth";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { STORE_THEME_CLASS, StoreThemeStyle } from "@/components/store-theme";

async function StoreName({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const [{ store, readOnly }, t] = await Promise.all([requireStore(storeId), getTranslations("store")]);
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Link href={`/s/${store.id}`} className="min-w-0">
        <p className="truncate font-semibold">{store.name}</p>
        {readOnly ? <p className="text-xs font-medium text-amber-700">{t("adminView")}</p> : null}
      </Link>
    </div>
  );
}

/** Header actions: settings for the owner, a way back to the admin panel for the super admin. */
async function HeaderActions({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const [{ readOnly }, t] = await Promise.all([requireStore(storeId), getTranslations("store")]);
  return readOnly ? (
    <Link href={`/admin/stores/${storeId}`} className="rounded-lg px-2 py-1 text-sm font-medium text-brand hover:bg-brand-soft">
      {t("leaveStore")}
    </Link>
  ) : (
    <Link
      href={`/s/${storeId}/settings`}
      aria-label={t("settings")}
      title={t("settings")}
      className="grid size-9 place-items-center rounded-full text-muted hover:bg-brand-soft hover:text-foreground"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    </Link>
  );
}

/** Applies the store's chosen color to the whole store area. */
async function StoreTheme({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store } = await requireStore(storeId);
  return <StoreThemeStyle color={store.brandColor} />;
}

/** Tells the owner the store is suspended, why, and what still works. */
async function SuspendedNotice({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store } = await requireStore(storeId);
  if (store.status !== "suspended") return null;
  const t = await getTranslations("store");
  return (
    <div role="alert" className="mb-4 grid gap-1 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
      <p className="font-semibold">{t("suspendedTitle")}</p>
      {store.suspendedReason ? <p>{t("reason", { reason: store.suspendedReason })}</p> : null}
      <p>
        {t("suspendedText")}
      </p>
    </div>
  );
}

/**
 * In the super admin's read-only view, a disabled fieldset turns off every form control and button
 * on the page (links still work), so nothing that would be rejected can be submitted.
 */
async function ReadOnlyGuard({ params, children }: { params: Promise<{ storeId: string }>; children: React.ReactNode }) {
  const { storeId } = await params;
  const { readOnly } = await requireStore(storeId);
  if (!readOnly) return children;
  return (
    <fieldset disabled className="contents">
      {children}
    </fieldset>
  );
}

export default function StoreLayout({ children, params }: LayoutProps<"/[locale]/s/[storeId]">) {
  return (
    <div className={`${STORE_THEME_CLASS} min-h-dvh pb-24`}>
      <Suspense fallback={null}>
        <StoreTheme params={params} />
      </Suspense>
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <Suspense fallback={<div className="h-9 w-40 animate-pulse rounded bg-foreground/5" />}>
            <StoreName params={params} />
          </Suspense>
          <div className="flex shrink-0 items-center gap-1">
            <Suspense fallback={null}>
              <LocaleSwitcher />
            </Suspense>
            <Suspense fallback={null}>
              <HeaderActions params={params} />
            </Suspense>
            <Suspense fallback={<span className="size-7" />}>
              <UserButton />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5">
        <Suspense fallback={null}>
          <SuspendedNotice params={params} />
        </Suspense>
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
          <ReadOnlyGuard params={params}>{children}</ReadOnlyGuard>
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <StoreNav />
      </Suspense>
    </div>
  );
}
