import Link from "next/link";
import { Suspense } from "react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { requireArea } from "@/server/auth";

export const metadata = { title: "Lojas" };

const STORE_LIMIT = 200;

async function Stores() {
  const ctx = await requireArea("admin");
  const stores = await ctx.stores.listReadable(STORE_LIMIT);
  if (stores.length === 0) return <EmptyState title="Nenhuma loja cadastrada ainda" />;
  return (
    <section className="grid gap-2">
      <p className="text-sm text-muted">
        {stores.length === STORE_LIMIT ? `${STORE_LIMIT} lojas mais recentes` : `${stores.length} ${stores.length === 1 ? "loja" : "lojas"}`}
      </p>
      <Card className="divide-y divide-border p-0">
        {stores.map((s) => (
          <Link key={s.id} href={`/admin/stores/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
            <div className="min-w-0">
              <p className="truncate font-medium">{s.name}</p>
              <p className="truncate text-sm text-muted">
                /{s.slug}
                {s.city ? ` · ${s.city}` : ""}
                {s.visibility === "public" ? " · na vitrine" : " · só clientes"}
              </p>
            </div>
            {s.status === "suspended" ? <Badge tone="danger">Suspensa</Badge> : <Badge tone="success">Ativa</Badge>}
          </Link>
        ))}
      </Card>
    </section>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title="Lojas" subtitle="Abra uma loja para ver detalhes, suspender ou reativar" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Stores />
      </Suspense>
    </>
  );
}
