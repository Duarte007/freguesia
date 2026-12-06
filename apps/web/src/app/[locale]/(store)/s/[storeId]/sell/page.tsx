import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { LinkButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { QuickSale } from "./quick-sale";

export const generateMetadata = metaTitle("sell", "metaTitle");

async function Sale({ storeId, customerId }: { storeId: string; customerId?: string }) {
  const { ctx, store } = await requireStore(storeId);
  const [products, customers] = await Promise.all([ctx.catalog.listProducts(storeId, { onlyActive: true }), ctx.customers.list(storeId)]);
  const sellable = products
    .map((p) => ({ id: p.id, name: p.name, imageUrl: p.imageUrl, variants: p.variants.filter((v) => v.isActive).map((v) => ({ id: v.id, name: v.name, priceCents: v.priceCents, isDefault: v.isDefault })) }))
    .filter((p) => p.variants.length > 0);
  const t = await getTranslations("sell");
  if (sellable.length === 0)
    return (
      <EmptyState title={t("noProductsTitle")} action={<LinkButton href={`/s/${storeId}/menu/new`}>{t("addProduct")}</LinkButton>}>
        {t("noProductsText")}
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

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/sell">) {
  const { storeId } = await params;
  const [customer, t] = await Promise.all([searchParams.then((s) => s.customer), getTranslations("sell")]);
  return (
    <div className="grid gap-4">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Sale storeId={storeId} customerId={typeof customer === "string" ? customer : undefined} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/sell">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
