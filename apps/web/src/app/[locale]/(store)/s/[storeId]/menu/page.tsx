import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl } from "@/lib/format";
import { requireStore } from "@/server/auth";
import { ProductThumb } from "@/components/catalog/product-thumb";
import { ToggleActive } from "./toggle-active";

export const generateMetadata = metaTitle("menu", "title");

async function Catalog({ storeId }: { storeId: string }) {
  const { ctx } = await requireStore(storeId);
  const [products, categories, t] = await Promise.all([ctx.catalog.listProducts(storeId), ctx.catalog.listCategories(storeId), getTranslations("menu")]);
  if (products.length === 0)
    return (
      <EmptyState
        title={t("emptyTitle")}
        action={<LinkButton href={`/s/${storeId}/menu/new`}>{t("addFirst")}</LinkButton>}
      >
        {t("emptyText")}
      </EmptyState>
    );
  const groups = [
    ...categories.map((c) => ({ id: c.id, name: c.name, items: products.filter((p) => p.categoryId === c.id) })),
    { id: "none", name: categories.length ? t("noCategory") : t("products"), items: products.filter((p) => !p.categoryId) },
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
                  <Link href={`/s/${storeId}/menu/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <ProductThumb url={p.imageUrl} className={p.isActive ? "" : "opacity-50"} />
                    <span className="min-w-0">
                    <p className={`truncate font-medium ${p.isActive ? "" : "text-muted"}`}>{p.name}</p>
                    <p className="text-sm text-muted">
                      {prices.length ? (min === max ? brl(min) : t("priceRange", { min: brl(min), max: brl(max) })) : t("noActivePrice")}
                      {p.variants.length > 1 ? ` · ${p.variants.map((v) => v.name).join(", ")}` : ""}
                    </p>
                    </span>
                  </Link>
                  {!p.isActive ? <Badge>{t("paused")}</Badge> : null}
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

async function PageBody({ params }: PageProps<"/[locale]/s/[storeId]/menu">) {
  const [{ storeId }, t] = await Promise.all([params, getTranslations("menu")]);
  return (
    <div className="grid gap-5">
      <PageHeader title={t("title")} action={<LinkButton href={`/s/${storeId}/menu/new`} size="sm">+ {t("product")}</LinkButton>} />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Catalog storeId={storeId} />
      </Suspense>
    </div>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/menu">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
