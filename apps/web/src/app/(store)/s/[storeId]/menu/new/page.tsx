import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { ProductForm } from "../product-form";

export const metadata = { title: "Novo produto" };

async function Form({ storeId }: { storeId: string }) {
  const { ctx } = await requireStore(storeId);
  const categories = await ctx.catalog.listCategories(storeId);
  return <ProductForm storeId={storeId} categories={categories} />;
}

async function PageBody({ params }: PageProps<"/s/[storeId]/menu/new">) {
  const { storeId } = await params;
  return (
    <div className="grid gap-5">
      <Link href={`/s/${storeId}/menu`} className="text-sm text-muted">← Cardápio</Link>
      <PageHeader title="Novo produto" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Form storeId={storeId} />
      </Suspense>
    </div>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/menu/new">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
