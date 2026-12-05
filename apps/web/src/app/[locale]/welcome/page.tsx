import { placeholderNames } from "@freguesia/core";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileForm } from "@/components/profile/profile-form";
import { Card } from "@/components/ui/card";
import { phoneBr } from "@/lib/format";
import { OWNER_INTENT_COOKIE } from "@/lib/owner-intent";
import { safeNext } from "@/lib/safe-next";
import { appContext } from "@/server/container";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("welcome"))("metaTitle") };
}

async function Step({ searchParams }: PageProps<"/[locale]/welcome">) {
  const { next, as } = await searchParams;
  const target = safeNext(next);
  const ctx = await appContext();
  if (!ctx) redirect("/sign-in");
  if (ctx.profileComplete || ctx.impersonatorId) redirect(target);
  // the email-based placeholder is not a name: leave the field empty
  const t = await getTranslations("welcome");
  const name = placeholderNames(ctx.user.email).includes(ctx.user.name) ? "" : ctx.user.name;
  // "Create a store account" preselects "I run a store" (query string, or the cookie set at sign-up)
  const wantsStore = as === "owner" || (await cookies()).has(OWNER_INTENT_COOKIE);
  return (
    <Card className="grid gap-4">
      <ProfileForm
        name={name}
        phone={phoneBr(ctx.user.phoneE164)}
        next={target}
        submitLabel={t("continue")}
        // the account type is asked once, here; owners and admins already have their role
        accountType={ctx.user.platformRole === "customer" ? (wantsStore ? "store_owner" : "customer") : undefined}
      />
    </Card>
  );
}

export default async function WelcomePage(props: PageProps<"/[locale]/welcome">) {
  const t = await getTranslations("welcome");
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 px-4 py-8">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted">{t("subtitle")}</p>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Step {...props} />
      </Suspense>
    </main>
  );
}
