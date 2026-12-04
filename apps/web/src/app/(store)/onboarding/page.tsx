import Link from "next/link";
import { Suspense } from "react";
import { requireArea } from "@/server/auth";
import { StoreForm } from "./store-form";
import { BackLink } from "@/components/ui/back-link";

export const metadata = { title: "Quero vender" };

async function Content() {
  const ctx = await requireArea("customer");
  const stores = ctx.user.platformRole === "customer" ? [] : await ctx.stores.listMine();
  return (
    <>
      {stores.length > 0 ? (
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm">
          Você já tem {stores.length === 1 ? "uma loja" : `${stores.length} lojas`}.{" "}
          <Link href="/s" className="font-medium text-brand underline">
            Ir para minhas lojas
          </Link>{" "}
          ou crie outra abaixo.
        </p>
      ) : null}
      <StoreForm />
    </>
  );
}

export default function Page() {
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 py-8">
      <header className="grid gap-2">
        <BackLink href="/">Freguesia</BackLink>
        <h1 className="text-3xl font-semibold tracking-tight">Quero vender</h1>
        <p className="text-muted">
          Cadastre sua loja em um minuto. CPF/CNPJ não é obrigatório agora. Depois você monta o cardápio e começa a anotar as
          vendas.
        </p>
      </header>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Content />
      </Suspense>
    </main>
  );
}
