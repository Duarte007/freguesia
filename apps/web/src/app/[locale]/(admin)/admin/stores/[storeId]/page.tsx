import { getTranslations } from "next-intl/server";
import { metaTitle } from "@/lib/meta";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuditList } from "@/components/admin/audit-list";
import { BackLink } from "@/components/ui/back-link";
import { Badge, Card, PageHeader } from "@/components/ui/card";
import { requireArea } from "@/server/auth";
import { StoreStatusForm } from "./store-status-form";

export const generateMetadata = metaTitle("admin", "store");

async function StoreDetail({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const ctx = await requireArea("admin");
  const store = /^[0-9a-f-]{36}$/i.test(storeId) ? await ctx.stores.findById(storeId) : null;
  if (!store) notFound();
  const [owner, log, t] = await Promise.all([
    ctx.admin.findUser(store.ownerUserId),
    ctx.admin.auditLog({ targetId: store.id, limit: 20 }),
    getTranslations("admin"),
  ]);
  const suspended = store.status === "suspended";
  return (
    <>
      <PageHeader
        title={store.name}
        subtitle={`/${store.slug}${store.city ? ` · ${store.city}` : ""}`}
        action={suspended ? <Badge tone="danger">{t("suspended")}</Badge> : <Badge tone="success">{t("active")}</Badge>}
      />
      <Card className="grid gap-2 text-sm">
        <p>
          <span className="text-muted">{t("owner")} </span>
          {owner ? (
            <Link href={`/admin/users/${owner.id}`} className="font-medium text-brand hover:underline">
              {owner.name}
            </Link>
          ) : (
            "—"
          )}
          {owner?.email ? <span className="text-muted"> · {owner.email}</span> : null}
        </p>
        <p>
          <span className="text-muted">{t("storefront")} </span>
          {store.visibility === "public" ? t("visibleToAll") : t("invitedOnly")}
          {store.acceptsCustomerOrders ? ` · ${t("takesAppOrders")}` : ""}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={`/s/${store.id}`} className="font-medium text-brand hover:underline">
            {t("openStoreReadOnly")}
          </Link>
          <Link href={`/stores/${store.slug}`} className="font-medium text-brand hover:underline">
            {t("publicPage")}
          </Link>
        </div>
      </Card>
      <section className="grid gap-2">
        <h2 className="font-semibold">{suspended ? t("storeSuspendedTitle") : t("suspendTitle")}</h2>
        <Card className="grid gap-3">
          {suspended ? (
            <p className="text-sm">
              {t("reasonLabel")} <span className="font-medium">{store.suspendedReason}</span>
            </p>
          ) : (
            <p className="text-sm text-muted">
              {t("suspendExplain")}
            </p>
          )}
          <StoreStatusForm storeId={store.id} suspended={suspended} />
        </Card>
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">{t("storeHistory")}</h2>
        <AuditList entries={log} showTarget={false} />
      </section>
    </>
  );
}

export default async function Page({ params }: PageProps<"/[locale]/admin/stores/[storeId]">) {
  const t = await getTranslations("admin");
  return (
    <>
      <BackLink href="/admin/stores">{t("storesTitle")}</BackLink>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <StoreDetail params={params} />
      </Suspense>
    </>
  );
}
