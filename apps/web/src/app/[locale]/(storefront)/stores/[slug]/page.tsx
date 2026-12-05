import { describeOpeningHours, menuSections } from "@freguesia/core";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { BackLink } from "@/components/ui/back-link";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { FavoriteButton } from "@/components/storefront/favorite-button";
import { OpenBadge } from "@/components/storefront/open-badge";
import { StoreAvatar } from "@/components/storefront/store-avatar";
import { StoreMenu } from "@/components/storefront/store-menu";
import { brl, phoneBr } from "@/lib/format";
import { getLabels } from "@/lib/labels-server";
import { storefront } from "@/server/container";
import { STORE_THEME_CLASS, StoreThemeStyle } from "@/components/store-theme";

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export async function generateMetadata({ params }: PageProps<"/[locale]/stores/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = SLUG.test(slug) ? await (await storefront()).findBySlug(slug) : null;
  return page ? { title: page.name, description: page.description ?? undefined } : { title: (await getTranslations("store"))("notFound") };
}

async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const [page, { userId }] = await Promise.all([(await storefront()).findBySlug(slug), auth()]);
  if (!page) notFound();
  const [t, labels] = await Promise.all([getTranslations("store"), getLabels()]);
  const sections = menuSections(page, { other: t("sectionOther"), menu: t("sectionMenu") });
  const place = [page.neighborhood, page.city].filter(Boolean).join(", ");
  const canOrder = page.acceptsCustomerOrders && !page.isMember;
  const whatsapp = page.phone ? `https://wa.me/${page.phone.replace(/\D/g, "")}` : null;
  return (
    <div className={STORE_THEME_CLASS}>
      <StoreThemeStyle color={page.brandColor} />
      <div className="h-28" style={{ backgroundColor: page.brandColor ?? "var(--brand)" }} />
      <div className="mx-auto -mt-20 grid max-w-xl gap-5 px-4 pb-6">
        <div className="flex items-start justify-between">
          <span className="rounded-lg bg-surface/90 px-2 py-1 backdrop-blur">
            <BackLink href="/explore">{t("backToExplore")}</BackLink>
          </span>
          {userId ? (
            <FavoriteButton storeId={page.id} slug={page.slug} favorite={page.isFavorite} />
          ) : (
            <Link
              href={`/sign-in?redirect_url=${encodeURIComponent(`/stores/${page.slug}`)}`}
              aria-label={t("signInToFavorite")}
              className="grid size-11 place-items-center rounded-full bg-surface/90 text-brand shadow-sm"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
              </svg>
            </Link>
          )}
        </div>
        <Card className="grid gap-3">
          <div className="flex items-center gap-3">
            <StoreAvatar name={page.name} color={page.brandColor} size="lg" />
            <div className="min-w-0">
              <h1 className="text-xl font-semibold leading-tight">{page.name}</h1>
              <p className="text-sm text-muted">
                {[page.cuisineTags.map(labels.cuisine).join(" · "), place].filter(Boolean).join(" — ")}
              </p>
            </div>
          </div>
          {page.description ? <p className="text-sm">{page.description}</p> : null}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <OpenBadge hours={page.openingHours} />
            {page.openingHours ? <span className="text-muted">{describeOpeningHours(page.openingHours, labels.openingHoursWords)}</span> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {page.acceptsCustomerOrders ? (
              <span>{t("delivery", { fee: page.defaultDeliveryFeeCents > 0 ? brl(page.defaultDeliveryFeeCents) : t("free") })}</span>
            ) : null}
            {page.isCustomer ? <Badge tone="brand">{t("youAreCustomer")}</Badge> : null}
          </div>
        </Card>

        {page.isMember ? (
          <Card className="flex items-center justify-between gap-3 bg-brand-soft">
            <p className="text-sm">{t("ownerPreview")}</p>
            <LinkButton href={`/s/${page.id}`} variant="secondary" size="sm">
              {t("backToStore")}
            </LinkButton>
          </Card>
        ) : !page.acceptsCustomerOrders ? (
          <Card className="grid gap-2 text-sm">
            <p>{t("noAppOrders")}</p>
            {whatsapp ? (
              <a href={whatsapp} target="_blank" rel="noreferrer" className="font-medium text-brand">
                {t("orderOnWhatsapp", { phone: phoneBr(page.phone) })}
              </a>
            ) : null}
          </Card>
        ) : null}

        {sections.length === 0 ? (
          <EmptyState title={t("emptyMenu")}>{t("emptyMenuHint")}</EmptyState>
        ) : (
          <StoreMenu storeId={page.id} slug={page.slug} sections={sections} canOrder={canOrder} />
        )}
      </div>
    </div>
  );
}

export default function Page({ params }: PageProps<"/[locale]/stores/[slug]">) {
  return (
    <main>
      <Suspense fallback={<div className="mx-auto mt-6 h-64 max-w-xl animate-pulse rounded-2xl bg-foreground/5" />}>
        <StorePage params={params} />
      </Suspense>
    </main>
  );
}
