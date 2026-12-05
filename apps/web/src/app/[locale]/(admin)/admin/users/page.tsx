import { getTranslations } from "next-intl/server";
import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { SearchBox } from "@/components/storefront/search-box";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { dateBr } from "@/lib/format";
import { requireArea } from "@/server/auth";

export const generateMetadata = metaTitle("admin", "users");

const roleTone = { customer: "neutral", store_owner: "brand", super_admin: "warning" } as const;

async function Users({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 100) || null;
  const ctx = await requireArea("admin");
  const [users, t, { ROLE: ROLE_LABEL }] = await Promise.all([ctx.admin.searchUsers(q, 100), getTranslations("admin"), getLabels()]);
  if (users.length === 0) return <EmptyState title={q ? t("noUserFor", { q }) : t("noUsers")} />;
  return (
    <Card className="divide-y divide-border p-0">
      {users.map((u) => (
        <Link key={u.id} href={`/admin/users/${u.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
          <div className="min-w-0">
            <p className="truncate font-medium">{u.name}</p>
            <p className="truncate text-sm text-muted">
              {u.email ?? t("noEmail")} · {t("since", { date: dateBr(u.createdAt) })}
              {u.storesCount ? ` · ${t("storeCount", { count: u.storesCount })}` : ""}
            </p>
          </div>
          <Badge tone={roleTone[u.platformRole]}>{ROLE_LABEL[u.platformRole]}</Badge>
        </Link>
      ))}
    </Card>
  );
}

export default async function Page({ searchParams }: PageProps<"/[locale]/admin/users">) {
  const t = await getTranslations("admin");
  return (
    <>
      <PageHeader title={t("users")} subtitle={t("usersSubtitle")} />
      <Suspense fallback={<div className="h-11" />}>
        <SearchBoxFromParams searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Users searchParams={searchParams as Promise<{ q?: string | string[] }>} />
      </Suspense>
    </>
  );
}

async function SearchBoxFromParams({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const [sp, t] = await Promise.all([searchParams, getTranslations("admin")]);
  return <SearchBox defaultValue={(Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? ""} placeholder={t("nameOrEmail")} />;
}
