import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { ProductForm } from "../product-form";
import { BackLink } from "@/components/ui/back-link";

export const generateMetadata = metaTitle("menu", "editProduct");

async function Form({ storeId, productId }: { storeId: string; productId: string }) {
  const { ctx } = await requireStore(storeId);
  const [product, categories] = await Promise.all([ctx.catalog.findProduct(productId), ctx.catalog.listCategories(storeId)]);
  if (!product || product.storeId !== storeId) notFound();
  return <ProductForm storeId={storeId} product={product} categories={categories} />;
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/menu/[productId]">) {
  const [{ storeId, productId }, { photo }, t] = await Promise.all([params, searchParams, getTranslations("menu")]);
  return (
    <div className="grid gap-5">
      <BackLink href={`/s/${storeId}/menu`}>{t("title")}</BackLink>
      <PageHeader title={t("editProduct")} />
      {photo === "failed" ? (
        <p role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          {t("photoUploadFailed")}
        </p>
      ) : null}
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Form storeId={storeId} productId={productId} />
      </Suspense>
    </div>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/menu/[productId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
