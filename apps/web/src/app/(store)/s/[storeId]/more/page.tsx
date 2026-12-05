import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";

export const metadata = { title: "Mais" };

const STORE_LINKS = [
  { href: "/orders", title: "Pedidos do app", text: "Aceitar ou recusar pedidos dos clientes" },
  { href: "/sales", title: "Vendas", text: "Todas as vendas, por mês" },
  { href: "/menu", title: "Cardápio", text: "Produtos, tamanhos e preços" },
  { href: "/cash", title: "Caixa", text: "Entradas, despesas e resultado do mês" },
  { href: "/reports", title: "Relatórios", text: "Gráfico do mês, mais vendidos e planilhas" },
  { href: "/settings", title: "Ajustes da loja", text: "Dados da loja, vitrine, Pix e prazos" },
];

function LinkList({ links }: { links: { href: string; title: string; text: string }[] }) {
  return (
    <Card className="divide-y divide-border p-0">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
          <div>
            <p className="font-medium">{l.title}</p>
            <p className="text-sm text-muted">{l.text}</p>
          </div>
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 18l6-6-6-6" />
          </svg>
        </Link>
      ))}
    </Card>
  );
}

async function Links({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  const { ctx, store, readOnly } = await requireStore(storeId);
  const stores = readOnly ? [] : await ctx.stores.listMine();
  const account = [
    ...(stores.length > 1 ? [{ href: "/s", title: "Trocar de loja", text: `Você tem ${stores.length} lojas` }] : []),
    { href: "/c/account", title: "Avisos no celular", text: "Receba um aviso quando chegar pedido novo" },
    { href: "/c", title: "Minhas compras", text: "O que você comprou fiado em outras lojas" },
  ];
  return (
    <>
      <LinkList
        links={[
          ...STORE_LINKS.map((l) => ({ ...l, href: `/s/${storeId}${l.href}` })),
          {
            href: `/stores/${store.slug}`,
            title: "Ver minha página",
            text: store.visibility === "public" ? "Como a loja aparece na vitrine" : "Só seus clientes veem",
          },
        ]}
      />
      {readOnly ? null : (
        <section className="grid gap-2">
          <h2 className="text-sm font-medium text-muted">Sua conta</h2>
          <LinkList links={account} />
        </section>
      )}
    </>
  );
}

export default function Page({ params }: PageProps<"/s/[storeId]/more">) {
  return (
    <div className="grid gap-5">
      <PageHeader title="Mais" />
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Links params={params} />
      </Suspense>
    </div>
  );
}
