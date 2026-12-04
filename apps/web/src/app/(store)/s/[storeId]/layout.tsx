import Link from "next/link";
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { StoreNav } from "@/components/store/store-nav";
import { requireStore } from "@/server/auth";

async function StoreName({ storeId }: { storeId: string }) {
  const { store } = await requireStore(storeId);
  return (
    <Link href={`/s/${store.id}/loja`} className="min-w-0">
      <p className="truncate font-semibold">{store.name}</p>
      <p className="text-xs text-muted">Ajustes da loja</p>
    </Link>
  );
}

export default async function StoreLayout({ children, params }: LayoutProps<"/s/[storeId]">) {
  const { storeId } = await params;
  return (
    <div className="min-h-dvh pb-24">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <Suspense fallback={<div className="h-9 w-40 animate-pulse rounded bg-foreground/5" />}>
            <StoreName storeId={storeId} />
          </Suspense>
          <Suspense fallback={<span className="size-7" />}>
            <UserButton />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-5">{children}</main>
      <StoreNav storeId={storeId} />
    </div>
  );
}
