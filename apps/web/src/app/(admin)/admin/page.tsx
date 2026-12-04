import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { requireArea } from "@/server/auth";

export const metadata = { title: "Super admin" };

const STORE_LIMIT = 200;

async function Stores() {
  const ctx = await requireArea("admin");
  const stores = await ctx.stores.listReadable(STORE_LIMIT);
  if (stores.length === 0) return <EmptyState title="Nenhuma loja cadastrada ainda" />;
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">
        Lojas ({stores.length === STORE_LIMIT ? `${STORE_LIMIT} mais recentes` : stores.length})
      </h2>
      <p className="text-sm text-muted">Abrir uma loja mostra tudo o que a dona vê, só para leitura.</p>
      <Card className="divide-y divide-border p-0">
        {stores.map((s) => (
          <Link key={s.id} href={`/s/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
            <div className="min-w-0">
              <p className="truncate font-medium">{s.name}</p>
              <p className="truncate text-sm text-muted">
                /{s.slug}
                {s.city ? ` · ${s.city}` : ""}
              </p>
            </div>
            <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 18l6-6-6-6" />
            </svg>
          </Link>
        ))}
      </Card>
    </section>
  );
}

export default function Page() {
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <header className="flex items-center justify-between">
        <span className="text-sm font-semibold text-muted">Freguesia</span>
        <Suspense fallback={<span className="size-7" />}>
          <UserButton />
        </Suspense>
      </header>
      <PageHeader title="Super admin" subtitle="Métricas, usuários e impersonation chegam na fase 5." />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Stores />
      </Suspense>
    </main>
  );
}
