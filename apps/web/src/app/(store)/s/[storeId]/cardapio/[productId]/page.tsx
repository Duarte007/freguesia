import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { ProductForm } from "../product-form";

export const metadata = { title: "Editar produto" };

async function Form({ storeId, productId }: { storeId: string; productId: string }) {
  const { ctx } = await requireStore(storeId);
  const [product, categories] = await Promise.all([ctx.catalog.findProduct(productId), ctx.catalog.listCategories(storeId)]);
  if (!product || product.storeId !== storeId) notFound();
  return <ProductForm storeId={storeId} product={product} categories={categories} />;
}

export default async function Page({ params }: PageProps<"/s/[storeId]/cardapio/[productId]">) {
  const { storeId, productId } = await params;
  return (
    <div className="grid gap-5">
      <Link href={`/s/${storeId}/cardapio`} className="text-sm text-muted">← Cardápio</Link>
      <PageHeader title="Editar produto" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Form storeId={storeId} productId={productId} />
      </Suspense>
    </div>
  );
}
