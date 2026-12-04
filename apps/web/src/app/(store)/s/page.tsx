import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { requireArea } from "@/server/auth";
import Link from "next/link";

export const metadata = { title: "Minhas lojas" };

async function Stores() {
  const ctx = await requireArea("store");
  const stores = await ctx.stores.listMine();
  if (stores.length === 0) redirect("/onboarding");
  if (stores.length === 1) redirect(`/s/${stores[0]!.id}`);
  return (
    <div className="grid gap-3">
      {stores.map((s) => (
        <Link key={s.id} href={`/s/${s.id}`}>
          <Card className="transition hover:border-brand">
            <p className="font-medium">{s.name}</p>
            <p className="text-sm text-muted">/{s.slug}</p>
          </Card>
        </Link>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 py-8">
      <PageHeader title="Minhas lojas" action={<LinkButton href="/onboarding" variant="secondary" size="sm">Nova loja</LinkButton>} />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Stores />
      </Suspense>
    </main>
  );
}
