import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { CustomerForm } from "../customer-form";
import { BackLink } from "@/components/ui/back-link";

export const generateMetadata = metaTitle("customers", "newCustomer");

async function Form({ storeId, next }: { storeId: string; next?: string }) {
  const { store } = await requireStore(storeId);
  return <CustomerForm storeId={storeId} next={next} defaultTerm={store.defaultPaymentTermDays} />;
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/customers/new">) {
  const { storeId } = await params;
  const [next, t] = await Promise.all([searchParams.then((s) => s.next), getTranslations("customers")]);
  return (
    <div className="grid gap-5">
      <BackLink href={`/s/${storeId}/customers`}>{t("title")}</BackLink>
      <PageHeader title={t("newCustomer")} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Form storeId={storeId} next={typeof next === "string" ? next : undefined} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/customers/new">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
