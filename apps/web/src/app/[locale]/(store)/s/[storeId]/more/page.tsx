import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";

export const generateMetadata = metaTitle("more", "title");

const STORE_LINKS = ["orders", "customers", "sales", "cash", "reports", "settings"] as const;

function LinkList({ links }: { links: { href: string; title: string; text: string }[] }) {
  return (
    <Card className="divide-y divide-border p-0">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
          <div>
            <p className="font-medium">{l.title}</p>
            <p className="text-sm text-muted">{l.text}</p>
          </div>
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </Link>
      ))}
    </Card>
  );
}

async function Links({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { ctx, store, readOnly } = await requireStore(storeId);
  const [stores, t] = await Promise.all([readOnly ? [] : ctx.stores.listMine(), getTranslations("more")]);
  const account = [
    ...(stores.length > 1 ? [{ href: "/s", title: t("switchStore"), text: t("youHaveStores", { count: stores.length }) }] : []),
    // only store accounts get here (the store area is closed to customers), so anyone here may open another store
    { href: "/onboarding", title: t("newStore"), text: t("newStoreText") },
    { href: "/c/account", title: t("phoneAlerts"), text: t("phoneAlertsText") },
    { href: "/c", title: t("myPurchases"), text: t("myPurchasesText") },
  ];
  return (
    <>
      <LinkList
        links={[
          ...STORE_LINKS.map((k) => ({ href: `/s/${storeId}/${k}`, title: t(`${k}.title`), text: t(`${k}.text`) })),
          {
            href: `/stores/${store.slug}`,
            title: t("myPage"),
            text: store.visibility === "public" ? t("myPagePublic") : t("myPagePrivate"),
          },
        ]}
      />
      {readOnly ? null : (
        <section className="grid gap-2">
          <h2 className="text-sm font-medium text-muted">{t("yourAccount")}</h2>
          <LinkList links={account} />
        </section>
      )}
    </>
  );
}

export default async function Page({ params }: PageProps<"/[locale]/s/[storeId]/more">) {
  const t = await getTranslations("more");
  return (
    <div className="grid gap-5">
      <PageHeader title={t("title")} />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Links params={params} />
      </Suspense>
    </div>
  );
}
