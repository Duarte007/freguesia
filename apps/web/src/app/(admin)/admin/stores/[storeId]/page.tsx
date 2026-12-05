import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AuditList } from "@/components/admin/audit-list";
import { BackLink } from "@/components/ui/back-link";
import { Badge, Card, PageHeader } from "@/components/ui/card";
import { requireArea } from "@/server/auth";
import { StoreStatusForm } from "./store-status-form";

export const metadata = { title: "Loja" };

async function StoreDetail({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const ctx = await requireArea("admin");
  const store = /^[0-9a-f-]{36}$/i.test(storeId) ? await ctx.stores.findById(storeId) : null;
  if (!store) notFound();
  const [owner, log] = await Promise.all([ctx.admin.findUser(store.ownerUserId), ctx.admin.auditLog({ targetId: store.id, limit: 20 })]);
  const suspended = store.status === "suspended";
  return (
    <>
      <PageHeader
        title={store.name}
        subtitle={`/${store.slug}${store.city ? ` · ${store.city}` : ""}`}
        action={suspended ? <Badge tone="danger">Suspensa</Badge> : <Badge tone="success">Ativa</Badge>}
      />
      <Card className="grid gap-2 text-sm">
        <p>
          <span className="text-muted">Dona: </span>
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
          <span className="text-muted">Vitrine: </span>
          {store.visibility === "public" ? "aparece para qualquer pessoa" : "só clientes convidados"}
          {store.acceptsCustomerOrders ? " · recebe pedidos pelo app" : ""}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href={`/s/${store.id}`} className="font-medium text-brand hover:underline">
            Abrir a loja (só leitura)
          </Link>
          <Link href={`/stores/${store.slug}`} className="font-medium text-brand hover:underline">
            Página pública
          </Link>
        </div>
      </Card>
      <section className="grid gap-2">
        <h2 className="font-semibold">{suspended ? "Loja suspensa" : "Suspender a loja"}</h2>
        <Card className="grid gap-3">
          {suspended ? (
            <p className="text-sm">
              Motivo: <span className="font-medium">{store.suspendedReason}</span>
            </p>
          ) : (
            <p className="text-sm text-muted">
              A loja sai da vitrine e não registra vendas nem pedidos novos, o cardápio fica travado e não entram clientes novos. Faturas, pagamentos
              e caixa continuam funcionando, para as dívidas antigas poderem ser pagas.
            </p>
          )}
          <StoreStatusForm storeId={store.id} suspended={suspended} />
        </Card>
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">Histórico desta loja</h2>
        <AuditList entries={log} showTarget={false} />
      </section>
    </>
  );
}

export default function Page({ params }: PageProps<"/admin/stores/[storeId]">) {
  return (
    <>
      <BackLink href="/admin/stores">Lojas</BackLink>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <StoreDetail params={params} />
      </Suspense>
    </>
  );
}
