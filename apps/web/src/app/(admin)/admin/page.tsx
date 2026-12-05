import Link from "next/link";
import { Suspense } from "react";
import { AuditList } from "@/components/admin/audit-list";
import { Card, PageHeader } from "@/components/ui/card";
import { brl } from "@/lib/format";
import { requireArea } from "@/server/auth";

export const metadata = { title: "Super admin" };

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
  const [o, recent] = await Promise.all([ctx.admin.overview(), ctx.admin.auditLog({ limit: 5 })]);
  return (
    <>
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Números da plataforma">
        <Stat label="Usuários" value={String(o.users)} hint={`+${o.newUsers30d} em 30 dias`} href="/admin/users" />
        <Stat label="Donos de loja" value={String(o.storeOwners)} href="/admin/users" />
        <Stat
          label="Lojas ativas"
          value={String(o.storesActive)}
          hint={o.storesSuspended ? `${o.storesSuspended} suspensa${o.storesSuspended > 1 ? "s" : ""}` : "nenhuma suspensa"}
          href="/admin/stores"
        />
        <Stat label="Vendas em 30 dias" value={brl(o.sales30dCents)} hint={`${o.sales30d} vendas`} />
        <Stat label="Pedidos pelo app" value={String(o.appOrders30d)} hint="em 30 dias" />
        <Stat label="Fiado em aberto" value={brl(o.openInvoicesCents)} hint="faturas não pagas" />
      </section>
      <section className="grid gap-2">
        <div className="flex items-end justify-between">
          <h2 className="font-semibold">Últimas ações</h2>
          <Link href="/admin/audit" className="text-sm font-medium text-brand">
            Ver tudo
          </Link>
        </div>
        <AuditList entries={recent} />
      </section>
    </>
  );
}

export default function Page() {
  return (
    <>
      <PageHeader title="Visão geral" subtitle="Números de toda a plataforma" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Overview />
      </Suspense>
    </>
  );
}
