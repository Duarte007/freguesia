import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { requireArea } from "@/server/auth";
import { AcceptInvite } from "./accept-invite";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("invite"))("metaTitle") };
}

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ctx = await requireArea("customer");
  const [invite, t] = await Promise.all([ctx.customers.previewInvite(token), getTranslations("invite")]);
  if (!invite)
    return (
      <Card className="grid gap-2 text-center">
        <p className="font-semibold">{t("invalid")}</p>
        <p className="text-sm text-muted">{t("invalidHint")}</p>
      </Card>
    );
  if (invite.linkedToOther)
    return (
      <Card className="grid gap-2 text-center">
        <p className="font-semibold">{t("used")}</p>
        <p className="text-sm text-muted">{t("usedHint", { store: invite.storeName })}</p>
      </Card>
    );
  return (
    <Card className="grid gap-4 text-center">
      <div className="grid gap-1">
        <p className="text-sm text-muted">{t("invited", { store: invite.storeName })}</p>
        <p className="text-2xl font-semibold">{invite.customerName}</p>
      </div>
      <p className="text-sm text-muted">
        {t("explain")}
      </p>
      <AcceptInvite token={token} alreadyLinked={invite.linkedToMe} />
    </Card>
  );
}

export default function Page({ params }: PageProps<"/[locale]/invite/[token]">) {
  return (
    <main className="mx-auto grid max-w-md gap-4 px-4 py-10">
      <h1 className="text-center text-sm font-semibold uppercase tracking-wide text-brand">Freguesia</h1>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Invite params={params} />
      </Suspense>
    </main>
  );
}
