import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuditList, ROLE_LABEL } from "@/components/admin/audit-list";
import { BackLink } from "@/components/ui/back-link";
import { Badge, Card, PageHeader } from "@/components/ui/card";
import { dateBr } from "@/lib/format";
import { requireArea } from "@/server/auth";
import { ImpersonateButton } from "./impersonate-button";
import { RoleForm } from "./role-form";

export const metadata = { title: "Usuário" };

async function UserDetail({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const ctx = await requireArea("admin");
  const user = /^[0-9a-f-]{36}$/i.test(userId) ? await ctx.admin.findUser(userId) : null;
  if (!user) notFound();
  const [log, stores] = await Promise.all([ctx.admin.auditLog({ targetId: user.id, limit: 20 }), ctx.stores.listReadable(200)]);
  const owned = stores.filter((s) => s.ownerUserId === user.id);
  const self = user.id === ctx.user.id;
  return (
    <>
      <PageHeader title={user.name} subtitle={`${user.email ?? "sem email"} · desde ${dateBr(user.createdAt)}`} action={<Badge>{ROLE_LABEL[user.platformRole]}</Badge>} />
      {owned.length ? (
        <section className="grid gap-2">
          <h2 className="font-semibold">Lojas</h2>
          <Card className="divide-y divide-border p-0">
            {owned.map((s) => (
              <Link key={s.id} href={`/admin/stores/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
                <span className="font-medium">{s.name}</span>
                {s.status === "suspended" ? <Badge tone="danger">Suspensa</Badge> : <Badge tone="success">Ativa</Badge>}
              </Link>
            ))}
          </Card>
        </section>
      ) : null}
      {self ? (
        <Card className="text-sm text-muted">Esta é a sua conta. Outro super admin precisa mudar o seu papel.</Card>
      ) : (
        <>
          <section className="grid gap-2">
            <h2 className="font-semibold">Papel na plataforma</h2>
            <Card>
              <RoleForm userId={user.id} role={user.platformRole} />
            </Card>
          </section>
          {user.platformRole === "super_admin" ? null : (
            <section className="grid gap-2">
              <h2 className="font-semibold">Suporte</h2>
              <Card className="grid gap-3">
                <p className="text-sm text-muted">
                  Abre o app como esta pessoa vê, por até 30 minutos, com uma faixa amarela no topo. Nada pode ser alterado nesse modo, e a
                  entrada fica no histórico. O plano gratuito do Clerk permite 5 por mês.
                </p>
                <ImpersonateButton userId={user.id} name={user.name} />
              </Card>
            </section>
          )}
        </>
      )}
      <section className="grid gap-2">
        <h2 className="font-semibold">Histórico desta pessoa</h2>
        <AuditList entries={log} showTarget={false} />
      </section>
    </>
  );
}

export default function Page({ params }: PageProps<"/admin/users/[userId]">) {
  return (
    <>
      <BackLink href="/admin/users">Usuários</BackLink>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <UserDetail params={params} />
      </Suspense>
    </>
  );
}
