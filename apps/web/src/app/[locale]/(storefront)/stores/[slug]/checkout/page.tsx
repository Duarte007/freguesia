import { DateTime, MAX_ORDER_DAYS_AHEAD } from "@freguesia/core";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/back-link";
import { requireArea } from "@/server/auth";
import { storefront } from "@/server/container";
import { STORE_THEME_CLASS, StoreThemeStyle } from "@/components/store-theme";
import { CheckoutForm } from "./checkout-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("checkout"))("title") };
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function Checkout({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  await requireArea("customer"); // creates the user row before ordering
  const page = await (await storefront()).findBySlug(slug);
  if (!page) notFound();
  if (!page.acceptsCustomerOrders || page.isMember) redirect(`/stores/${slug}`);
  const today = DateTime.now();
  const t = await getTranslations("checkout");
  const menu = page.products.flatMap((p) => p.variants.map((v) => ({ variantId: v.id, productName: p.name, variantName: v.name, priceCents: v.priceCents })));
  return (
    <div className={`${STORE_THEME_CLASS} grid gap-4`}>
      <StoreThemeStyle color={page.brandColor} />
      <BackLink href={`/stores/${slug}`}>{page.name}</BackLink>
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <CheckoutForm
        storeId={page.id}
        slug={page.slug}
        storeName={page.name}
        menu={menu}
        deliveryFeeCents={page.defaultDeliveryFeeCents}
        minDate={today.toDateString()}
        maxDate={today.addDays(MAX_ORDER_DAYS_AHEAD).toDateString()}
      />
    </div>
  );
}

export default function Page({ params }: PageProps<"/[locale]/stores/[slug]/checkout">) {
  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Checkout params={params} />
      </Suspense>
    </main>
  );
}
