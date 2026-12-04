import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { requireArea } from "@/server/auth";
import { AcceptInvite } from "./accept-invite";

export const metadata = { title: "Convite" };

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await requireArea("customer");
  const invite = await ctx.customers.previewInvite(token);
  if (!invite)
    return (
      <Card className="grid gap-2 text-center">
        <p className="font-semibold">Convite inválido ou já usado</p>
        <p className="text-sm text-muted">Peça um link novo para a loja.</p>
      </Card>
    );
  if (invite.linkedToOther)
    return (
      <Card className="grid gap-2 text-center">
        <p className="font-semibold">Este convite já foi usado</p>
        <p className="text-sm text-muted">Se for o seu cadastro, fale com {invite.storeName}.</p>
      </Card>
    );
  return (
    <Card className="grid gap-4 text-center">
      <div className="grid gap-1">
        <p className="text-sm text-muted">{invite.storeName} convidou</p>
        <p className="text-2xl font-semibold">{invite.customerName}</p>
      </div>
      <p className="text-sm text-muted">
        Aceitando, você acompanha pelo app tudo o que comprou nessa loja, quanto deve e as faturas.
      </p>
      <AcceptInvite token={token} alreadyLinked={invite.linkedToMe} />
    </Card>
  );
}

export default function Page({ params }: PageProps<"/invite/[token]">) {
  return (
    <main className="mx-auto grid max-w-md gap-4 px-4 py-10">
      <h1 className="text-center text-sm font-semibold uppercase tracking-wide text-brand">Freguesia</h1>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Invite params={params} />
      </Suspense>
    </main>
  );
}
