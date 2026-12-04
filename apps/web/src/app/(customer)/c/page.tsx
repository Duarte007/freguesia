import { Suspense } from "react";
import { requireArea } from "@/server/auth";

async function SessionInfo() {
  const session = await requireArea("customer");
  return <p className="text-xs text-foreground/50">Perfil: {session.role}</p>;
}

export default function Page() {
  return (
    <main className="mx-auto max-w-md space-y-2 px-4 py-8">
      <h1 className="text-2xl font-semibold">Minhas compras</h1>
      <p className="text-foreground/70">Histórico de pedidos, faturas e quanto você deve aparecem aqui (fase 1).</p>
      <Suspense fallback={<p className="h-4 w-24 animate-pulse rounded bg-foreground/10" />}>
        <SessionInfo />
      </Suspense>
    </main>
  );
}
