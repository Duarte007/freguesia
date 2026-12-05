import { Suspense } from "react";
import { AuditList } from "@/components/admin/audit-list";
import { PageHeader } from "@/components/ui/card";
import { requireArea } from "@/server/auth";

export const metadata = { title: "Histórico do admin" };

async function Log() {
  const ctx = await requireArea("admin");
  return <AuditList entries={await ctx.admin.auditLog({ limit: 100 })} />;
}

export default function Page() {
  return (
    <>
      <PageHeader title="Histórico" subtitle="Tudo o que os super admins fizeram (últimas 100 ações)" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Log />
      </Suspense>
    </>
  );
}
