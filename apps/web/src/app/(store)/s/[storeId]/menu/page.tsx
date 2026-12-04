import Link from "next/link";
import { Suspense } from "react";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl } from "@/lib/format";
import { BackLink } from "@/components/ui/back-link";
import { requireStore } from "@/server/auth";
import { ToggleActive } from "./toggle-active";

export const metadata = { title: "Cardápio" };

async function Catalog({ storeId }: { storeId: string }) {
  const { ctx } = await requireStore(storeId);
  const [products, categories] = await Promise.all([ctx.catalog.listProducts(storeId), ctx.catalog.listCategories(storeId)]);
  if (products.length === 0)
    return (
      <EmptyState
        title="Seu cardápio está vazio"
        action={<LinkButton href={`/s/${storeId}/menu/new`}>Cadastrar primeiro produto</LinkButton>}
      >
        Cadastre marmitas, lanches e o que mais vender. Cada produto pode ter tamanhos com preços diferentes.
      </EmptyState>
    );
  const groups = [
    ...categories.map((c) => ({ id: c.id, name: c.name, items: products.filter((p) => p.categoryId === c.id) })),
    { id: "none", name: categories.length ? "Sem categoria" : "Produtos", items: products.filter((p) => !p.categoryId) },
  ].filter((g) => g.items.length);

  return (
    <div className="grid gap-5">
      {groups.map((g) => (
        <section key={g.id} className="grid gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{g.name}</h2>
          <Card className="divide-y divide-border p-0">
            {g.items.map((p) => {
              const prices = p.variants.filter((v) => v.isActive).map((v) => v.priceCents);
              const min = Math.min(...prices);
              const max = Math.max(...prices);
              return (
                <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={`/s/${storeId}/menu/${p.id}`} className="min-w-0 flex-1">
                    <p className={`truncate font-medium ${p.isActive ? "" : "text-muted"}`}>{p.name}</p>
                    <p className="text-sm text-muted">
                      {prices.length ? (min === max ? brl(min) : `${brl(min)} a ${brl(max)}`) : "sem preço ativo"}
                      {p.variants.length > 1 ? ` · ${p.variants.map((v) => v.name).join(", ")}` : ""}
                    </p>
                  </Link>
                  {!p.isActive ? <Badge>Pausado</Badge> : null}
                  <ToggleActive storeId={storeId} productId={p.id} active={p.isActive} />
                </div>
              );
            })}
          </Card>
        </section>
      ))}
    </div>
  );
}

async function PageBody({ params }: PageProps<"/s/[storeId]/menu">) {
  const { storeId } = await params;
  return (
    <div className="grid gap-5">
      <BackLink href={`/s/${storeId}/more`}>Mais</BackLink>
      <PageHeader title="Cardápio" action={<LinkButton href={`/s/${storeId}/menu/new`} size="sm">+ Produto</LinkButton>} />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Catalog storeId={storeId} />
      </Suspense>
    </div>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/menu">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
