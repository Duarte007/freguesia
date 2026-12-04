import { Suspense } from "react";
import { requireArea } from "@/server/auth";

async function SessionInfo() {
  const session = await requireArea("admin");
  return <p className="text-xs text-foreground/50">Perfil: {session.user.platformRole}</p>;
}

export default function Page() {
  return (
    <main className="mx-auto max-w-md space-y-2 px-4 py-8">
      <h1 className="text-2xl font-semibold">Super admin</h1>
      <p className="text-foreground/70">Métricas gerais, usuários e impersonation aparecem aqui (fase 5).</p>
      <Suspense fallback={<p className="h-4 w-24 animate-pulse rounded bg-foreground/10" />}>
        <SessionInfo />
      </Suspense>
    </main>
  );
}
