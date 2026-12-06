import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { metaTitle } from "@/lib/meta";
import { Suspense } from "react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { requireArea } from "@/server/auth";

export const generateMetadata = metaTitle("admin", "storesTitle");

const STORE_LIMIT = 200;

async function Stores() {
  const ctx = await requireArea("admin");
  const [stores, t] = await Promise.all([ctx.stores.listReadable(STORE_LIMIT), getTranslations("admin")]);
  if (stores.length === 0) return <EmptyState title={t("noStores")} />;
  return (
    <section className="grid grid-cols-1 gap-2">
      <p className="text-sm text-muted">
        {stores.length === STORE_LIMIT ? t("latestStores", { count: STORE_LIMIT }) : t("storeCount", { count: stores.length })}
      </p>
      <Card className="divide-y divide-border p-0">
        {stores.map((s) => (
          <Link key={s.id} href={`/admin/stores/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
            <div className="min-w-0">
              <p className="truncate font-medium">{s.name}</p>
              <p className="truncate text-sm text-muted">
                /{s.slug}
                {s.city ? ` · ${s.city}` : ""}
                {` · ${s.visibility === "public" ? t("inStorefront") : t("customersOnly")}`}
              </p>
            </div>
            {s.status === "suspended" ? <Badge tone="danger">{t("suspended")}</Badge> : <Badge tone="success">{t("active")}</Badge>}
          </Link>
        ))}
      </Card>
    </section>
  );
}

export default async function Page() {
  const t = await getTranslations("admin");
  return (
    <>
      <PageHeader title={t("storesTitle")} subtitle={t("storesSubtitle")} />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Stores />
      </Suspense>
    </>
  );
}
