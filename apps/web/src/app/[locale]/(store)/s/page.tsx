import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { requireArea } from "@/server/auth";
import { Link } from "@/i18n/navigation";

export const generateMetadata = metaTitle("store", "myStores");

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

export default async function Page() {
  const t = await getTranslations("store");
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 py-8">
      <PageHeader title={t("myStores")} action={<LinkButton href="/onboarding" variant="secondary" size="sm">{t("newStore")}</LinkButton>} />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Stores />
      </Suspense>
    </main>
  );
}
