import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { BackLink } from "@/components/ui/back-link";
import { requireStore } from "@/server/auth";
import { SettingsForm } from "./settings-form";

export const generateMetadata = metaTitle("settings", "title");

async function Settings({ storeId }: { storeId: string }) {
  const { store } = await requireStore(storeId);
  return <SettingsForm store={store} />;
}

async function PageBody({ params }: PageProps<"/[locale]/s/[storeId]/settings">) {
  const [{ storeId }, t, tm] = await Promise.all([params, getTranslations("settings"), getTranslations("more")]);
  return (
    <div className="grid gap-4">
      <BackLink href={`/s/${storeId}/more`}>{tm("title")}</BackLink>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Settings storeId={storeId} />
      </Suspense>
    </div>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/settings">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
