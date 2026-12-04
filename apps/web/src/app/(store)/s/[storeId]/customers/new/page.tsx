import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/card";
import { requireStore } from "@/server/auth";
import { CustomerForm } from "../customer-form";

export const metadata = { title: "Novo cliente" };

async function Form({ storeId, next }: { storeId: string; next?: string }) {
  const { store } = await requireStore(storeId);
  return <CustomerForm storeId={storeId} next={next} defaultTerm={store.defaultPaymentTermDays} />;
}

async function PageBody({ params, searchParams }: PageProps<"/s/[storeId]/customers/new">) {
  const { storeId } = await params;
  const next = (await searchParams).next;
  return (
    <div className="grid gap-5">
      <Link href={`/s/${storeId}/customers`} className="text-sm text-muted">← Clientes</Link>
      <PageHeader title="Novo cliente" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Form storeId={storeId} next={typeof next === "string" ? next : undefined} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/s/[storeId]/customers/new">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
