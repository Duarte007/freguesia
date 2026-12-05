import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { metaTitle } from "@/lib/meta";
import { AuditList } from "@/components/admin/audit-list";
import { PageHeader } from "@/components/ui/card";
import { requireArea } from "@/server/auth";

export const generateMetadata = metaTitle("admin", "auditMeta");

async function Log() {
  const ctx = await requireArea("admin");
  return <AuditList entries={await ctx.admin.auditLog({ limit: 100 })} />;
}

export default async function Page() {
  const t = await getTranslations("admin");
  return (
    <>
      <PageHeader title={t("auditTitle")} subtitle={t("auditSubtitle")} />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Log />
      </Suspense>
    </>
  );
}
