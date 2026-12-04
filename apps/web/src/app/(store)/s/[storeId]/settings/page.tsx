import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { BackLink } from "@/components/ui/back-link";
import { requireStore } from "@/server/auth";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Ajustes da loja" };

async function Settings({ storeId }: { storeId: string }) {
  const { store } = await requireStore(storeId);
  return <SettingsForm store={store} />;
}

async function PageBody({ params }: PageProps<"/s/[storeId]/settings">) {
  const { storeId } = await params;
  return (
    <div className="grid gap-4">
      <BackLink href={`/s/${storeId}/more`}>Mais</BackLink>
      <PageHeader title="Ajustes da loja" subtitle="Dados da loja, Pix e valores padrão das vendas." />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Settings storeId={storeId} />
      </Suspense>
    </div>
  );
}

// Route params are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/settings">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
