import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { requireArea } from "@/server/auth";
import { StoreForm } from "./store-form";
import { BackLink } from "@/components/ui/back-link";

export const generateMetadata = metaTitle("onboarding", "title");

async function Content() {
  const ctx = await requireArea("customer");
  const stores = ctx.user.platformRole === "customer" ? [] : await ctx.stores.listMine();
  const t = await getTranslations("onboarding");
  return (
    <>
      {stores.length > 0 ? (
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm">
          {t("alreadyHave", { count: stores.length })}{" "}
          <Link href="/s" className="font-medium text-brand underline">
            {t("goToStores")}
          </Link>{" "}
          {t("orCreateAnother")}
        </p>
      ) : null}
      <StoreForm />
    </>
  );
}

export default async function Page() {
  const t = await getTranslations("onboarding");
  return (
    <main className="mx-auto grid max-w-md gap-6 px-4 py-8">
      <header className="grid gap-2">
        <BackLink href="/">Freguesia</BackLink>
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted">
          {t("intro")}
        </p>
      </header>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Content />
      </Suspense>
    </main>
  );
}
