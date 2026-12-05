import Link from "next/link";
import { Suspense } from "react";
import { ROLE_LABEL } from "@/components/admin/audit-list";
import { SearchBox } from "@/components/storefront/search-box";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { dateBr } from "@/lib/format";
import { requireArea } from "@/server/auth";

export const metadata = { title: "Usuários" };

const roleTone = { customer: "neutral", store_owner: "brand", super_admin: "warning" } as const;

async function Users({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 100) || null;
  const ctx = await requireArea("admin");
  const users = await ctx.admin.searchUsers(q, 100);
  if (users.length === 0) return <EmptyState title={q ? `Ninguém encontrado para “${q}”` : "Nenhum usuário ainda"} />;
  return (
    <Card className="divide-y divide-border p-0">
      {users.map((u) => (
        <Link key={u.id} href={`/admin/users/${u.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
          <div className="min-w-0">
            <p className="truncate font-medium">{u.name}</p>
            <p className="truncate text-sm text-muted">
              {u.email ?? "sem email"} · desde {dateBr(u.createdAt)}
              {u.storesCount ? ` · ${u.storesCount} ${u.storesCount === 1 ? "loja" : "lojas"}` : ""}
            </p>
          </div>
          <Badge tone={roleTone[u.platformRole]}>{ROLE_LABEL[u.platformRole]}</Badge>
        </Link>
      ))}
    </Card>
  );
}

export default function Page({ searchParams }: PageProps<"/admin/users">) {
  return (
    <>
      <PageHeader title="Usuários" subtitle="Busque por nome ou email (os 100 mais recentes)" />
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
  const sp = await searchParams;
  return <SearchBox defaultValue={(Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? ""} placeholder="Nome ou email" />;
}
