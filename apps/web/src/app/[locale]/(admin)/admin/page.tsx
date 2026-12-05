import { getTranslations } from "next-intl/server";
import { metaTitle } from "@/lib/meta";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { AuditList } from "@/components/admin/audit-list";
import { Card, PageHeader } from "@/components/ui/card";
import { brl } from "@/lib/format";
import { requireArea } from "@/server/auth";

export const generateMetadata = metaTitle("admin", "metaTitle");

function Stat({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (
    <Card className="grid gap-0.5 p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </Card>
  );
  return href ? (
    <Link href={href} className="rounded-2xl hover:ring-2 hover:ring-brand/30">
      {body}
    </Link>
  ) : (
    body
  );
}

async function Overview() {
  const ctx = await requireArea("admin");
  const [o, recent, t] = await Promise.all([ctx.admin.overview(), ctx.admin.auditLog({ limit: 5 }), getTranslations("admin")]);
  return (
    <>
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label={t("platformNumbers")}>
        <Stat label={t("users")} value={String(o.users)} hint={t("newIn30Days", { count: o.newUsers30d })} href="/admin/users" />
        <Stat label={t("storeOwners")} value={String(o.storeOwners)} href="/admin/users" />
        <Stat
          label={t("activeStores")}
          value={String(o.storesActive)}
          hint={t("suspendedCount", { count: o.storesSuspended })}
          href="/admin/stores"
        />
        <Stat label={t("sales30d")} value={brl(o.sales30dCents)} hint={t("salesCount", { count: o.sales30d })} />
        <Stat label={t("appOrders")} value={String(o.appOrders30d)} hint={t("in30Days")} />
        <Stat label={t("openCredit")} value={brl(o.openInvoicesCents)} hint={t("unpaidInvoices")} />
      </section>
      <section className="grid gap-2">
        <div className="flex items-end justify-between">
          <h2 className="font-semibold">{t("latestActions")}</h2>
          <Link href="/admin/audit" className="text-sm font-medium text-brand">
            {t("seeAll")}
          </Link>
        </div>
        <AuditList entries={recent} />
      </section>
    </>
  );
}

export default async function Page() {
  const t = await getTranslations("admin");
  return (
    <>
      <PageHeader title={t("overviewTitle")} subtitle={t("overviewSubtitle")} />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Overview />
      </Suspense>
    </>
  );
}
