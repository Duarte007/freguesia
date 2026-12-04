import { Suspense } from "react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { QuickSale } from "./quick-sale";

export const metadata = { title: "Vender" };

async function Sale({ storeId, customerId }: { storeId: string; customerId?: string }) {
  const { ctx, store } = await requireStore(storeId);
  const [products, customers] = await Promise.all([ctx.catalog.listProducts(storeId, { onlyActive: true }), ctx.customers.list(storeId)]);
  const sellable = products
    .map((p) => ({ id: p.id, name: p.name, variants: p.variants.filter((v) => v.isActive).map((v) => ({ id: v.id, name: v.name, priceCents: v.priceCents, isDefault: v.isDefault })) }))
    .filter((p) => p.variants.length > 0);
  if (sellable.length === 0)
    return (
      <EmptyState title="Cadastre produtos primeiro" action={<LinkButton href={`/s/${storeId}/menu/new`}>Cadastrar produto</LinkButton>}>
        A venda rápida usa os produtos ativos do cardápio.
      </EmptyState>
    );
  return (
    <QuickSale
      storeId={storeId}
      products={sellable}
      customers={customers.map((c) => ({ id: c.id, name: c.displayName, discountPercent: c.defaultDiscountPercent }))}
      initialCustomerId={customers.some((c) => c.id === customerId) ? customerId : undefined}
      defaultDeliveryFeeCents={store.defaultDeliveryFeeCents}
    />
  );
}

async function PageBody({ params, searchParams }: PageProps<"/s/[storeId]/sell">) {
  const { storeId } = await params;
  const customer = (await searchParams).customer;
  return (
    <div className="grid gap-4">
      <PageHeader title="Nova venda" subtitle="Anote o que o cliente levou. Vai para a conta dele." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Sale storeId={storeId} customerId={typeof customer === "string" ? customer : undefined} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/sell">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
