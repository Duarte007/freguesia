import Link from "next/link";
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { StoreNav } from "@/components/store/store-nav";
import { requireStore } from "@/server/auth";

async function StoreName({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { store, readOnly } = await requireStore(storeId);
  if (readOnly)
    return (
      <div className="min-w-0">
        <p className="truncate font-semibold">{store.name}</p>
        <p className="text-xs font-medium text-amber-700">Visão do admin · somente leitura</p>
      </div>
    );
  return (
    <Link href={`/s/${store.id}/settings`} className="min-w-0">
      <p className="truncate font-semibold">{store.name}</p>
      <p className="text-xs text-muted">Ajustes da loja</p>
    </Link>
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

export default function StoreLayout({ children, params }: LayoutProps<"/s/[storeId]">) {
  return (
    <div className="min-h-dvh pb-24">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <Suspense fallback={<div className="h-9 w-40 animate-pulse rounded bg-foreground/5" />}>
            <StoreName params={params} />
          </Suspense>
          <Suspense fallback={<span className="size-7" />}>
            <UserButton />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5">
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
