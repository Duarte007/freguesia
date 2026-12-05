import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { ProductForm } from "../product-form";
import { BackLink } from "@/components/ui/back-link";

export const generateMetadata = metaTitle("menu", "newProduct");

async function Form({ storeId }: { storeId: string }) {
  const { ctx } = await requireStore(storeId);
  const categories = await ctx.catalog.listCategories(storeId);
  return <ProductForm storeId={storeId} categories={categories} />;
}

async function PageBody({ params }: PageProps<"/[locale]/s/[storeId]/menu/new">) {
  const [{ storeId }, t] = await Promise.all([params, getTranslations("menu")]);
  return (
    <div className="grid gap-5">
      <BackLink href={`/s/${storeId}/menu`}>{t("title")}</BackLink>
      <PageHeader title={t("newProduct")} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Form storeId={storeId} />
      </Suspense>
    </div>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/menu/new">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
