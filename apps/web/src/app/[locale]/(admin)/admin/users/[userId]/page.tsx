import { getTranslations } from "next-intl/server";
import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuditList } from "@/components/admin/audit-list";
import { BackLink } from "@/components/ui/back-link";
import { Badge, Card, PageHeader } from "@/components/ui/card";
import { dateBr } from "@/lib/format";
import { requireArea } from "@/server/auth";
import { ImpersonateButton } from "./impersonate-button";
import { RoleForm } from "./role-form";

export const generateMetadata = metaTitle("admin", "user");

async function UserDetail({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const ctx = await requireArea("admin");
  const user = /^[0-9a-f-]{36}$/i.test(userId) ? await ctx.admin.findUser(userId) : null;
  if (!user) notFound();
  const [log, owned, t, { ROLE: ROLE_LABEL }] = await Promise.all([
    ctx.admin.auditLog({ targetId: user.id, limit: 20 }),
    ctx.admin.storesOwnedBy(user.id),
    getTranslations("admin"),
    getLabels(),
  ]);
  const self = user.id === ctx.user.id;
  return (
    <>
      <PageHeader title={user.name} subtitle={`${user.email ?? t("noEmail")} · ${t("since", { date: dateBr(user.createdAt) })}`} action={<Badge>{ROLE_LABEL[user.platformRole]}</Badge>} />
      {owned.length ? (
        <section className="grid gap-2">
          <h2 className="font-semibold">{t("storesTitle")}</h2>
          <Card className="divide-y divide-border p-0">
            {owned.map((s) => (
              <Link key={s.id} href={`/admin/stores/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
                <span className="font-medium">{s.name}</span>
                {s.status === "suspended" ? <Badge tone="danger">{t("suspended")}</Badge> : <Badge tone="success">{t("active")}</Badge>}
              </Link>
            ))}
          </Card>
        </section>
      ) : null}
      {self ? (
        <Card className="text-sm text-muted">{t("selfAccount")}</Card>
      ) : (
        <>
          <section className="grid gap-2">
            <h2 className="font-semibold">{t("platformRole")}</h2>
            <Card>
              <RoleForm userId={user.id} role={user.platformRole} />
            </Card>
          </section>
          {user.platformRole === "super_admin" ? null : (
            <section className="grid gap-2">
              <h2 className="font-semibold">{t("support")}</h2>
              <Card className="grid gap-3">
                <p className="text-sm text-muted">
                  {t("supportHint")}
                </p>
                <ImpersonateButton userId={user.id} name={user.name} />
              </Card>
            </section>
          )}
        </>
      )}
      <section className="grid gap-2">
        <h2 className="font-semibold">{t("userHistory")}</h2>
        <AuditList entries={log} showTarget={false} />
      </section>
    </>
  );
}

export default async function Page({ params }: PageProps<"/[locale]/admin/users/[userId]">) {
  const t = await getTranslations("admin");
  return (
    <>
      <BackLink href="/admin/users">{t("users")}</BackLink>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <UserDetail params={params} />
      </Suspense>
    </>
  );
}
