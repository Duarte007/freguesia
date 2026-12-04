import Link from "next/link";
import { Suspense } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { appContext } from "@/server/container";

async function AdminLink() {
  const ctx = await appContext();
  if (ctx?.user.platformRole !== "super_admin") return null;
  return (
    <Link href="/admin" className="flex h-12 items-center justify-center rounded-xl border border-foreground/20 font-medium">
      Painel do admin
    </Link>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between px-4 py-8">
      <header className="flex items-center justify-between">
        <span className="text-xl font-semibold tracking-tight">Freguesia</span>
        <Suspense fallback={<span className="size-7" />}>
          <Show when="signed-in">
            <UserButton />
          </Show>
        </Suspense>
      </header>

      <section className="space-y-4">
        <h1 className="text-3xl font-semibold leading-tight">Suas vendas e o fiado do mês, sem caderno.</h1>
        <p className="text-foreground/70">
          A loja registra o que vendeu, o cliente acompanha quanto deve e paga com Pix. Tudo num lugar só.
        </p>
      </section>

      <Suspense fallback={<div className="h-12 animate-pulse rounded-xl bg-foreground/10" />}>
      <nav className="grid gap-3">
        <Link href="/explore" className="flex h-12 items-center justify-center rounded-xl border border-foreground/20 font-medium">
          Explorar lojas
        </Link>
        <Show when="signed-out">
          <SignInButton mode="modal">
            <button type="button" className="h-12 rounded-xl bg-foreground font-medium text-background">
              Entrar
            </button>
          </SignInButton>
        </Show>
        <Show when="signed-in">
          <Link href="/c" className="flex h-12 items-center justify-center rounded-xl bg-foreground font-medium text-background">
            Minhas compras
          </Link>
          <Link href="/s" className="flex h-12 items-center justify-center rounded-xl border border-foreground/20 font-medium">
            Minha loja
          </Link>
          <AdminLink />
        </Show>
      </nav>
      </Suspense>
    </main>
  );
}
