import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/card";

export const metadata = { title: "Mais" };

const LINKS = [
  { href: "/sales", title: "Vendas", text: "Todas as vendas, por mês" },
  { href: "/menu", title: "Cardápio", text: "Produtos, tamanhos e preços" },
  { href: "/cash", title: "Caixa", text: "Entradas, despesas e resultado do mês" },
  { href: "/settings", title: "Ajustes da loja", text: "Dados da loja, Pix e prazos" },
];

async function Links({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  return (
    <Card className="divide-y divide-border p-0">
      {LINKS.map((l) => (
        <Link key={l.href} href={`/s/${storeId}${l.href}`} className="flex items-center justify-between px-4 py-3">
          <div>
            <p className="font-medium">{l.title}</p>
            <p className="text-sm text-muted">{l.text}</p>
          </div>
          <span className="text-muted">→</span>
        </Link>
      ))}
    </Card>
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
