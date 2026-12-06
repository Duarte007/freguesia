import { metaTitle } from "@/lib/meta";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/ui/back-link";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { brl, phoneBr } from "@/lib/format";
import { requireStore } from "@/server/auth";

export const generateMetadata = metaTitle("customers", "title");

async function Customers({ storeId, q }: { storeId: string; q: string }) {
  const { ctx } = await requireStore(storeId);
  const [customers, balances, t] = await Promise.all([ctx.customers.list(storeId), ctx.customers.balances(storeId), getTranslations("customers")]);
  if (customers.length === 0)
    return (
      <EmptyState title={t("noCustomers")} action={<LinkButton href={`/s/${storeId}/customers/new`}>{t("addCustomer")}</LinkButton>}>
        {t("noCustomersText")}
      </EmptyState>
    );
  const bal = new Map(balances.map((b) => [b.storeCustomerId, b]));
  const term = q.trim().toLowerCase();
  const list = customers.filter((c) => !term || c.displayName.toLowerCase().includes(term) || (c.phoneE164 ?? "").includes(term.replace(/\D/g, "") || "§"));
  return (
    <Card className="divide-y divide-border p-0">
      {list.map((c) => {
        const b = bal.get(c.id);
        const owed = (b?.unbilledCents ?? 0) + (b?.invoicedOpenCents ?? 0);
        return (
          <Link key={c.id} href={`/s/${storeId}/customers/${c.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="w-0 min-w-0 flex-1">
              <p className="truncate font-medium">{c.displayName}</p>
              <p className="text-sm text-muted">{phoneBr(c.phoneE164) || c.email || t("noContact")}</p>
            </div>
            <div className="grid justify-items-end gap-1">
              <span className={`font-semibold ${b?.overdueInvoices ? "text-danger" : owed ? "text-brand" : "text-muted"}`}>{brl(owed)}</span>
              {c.userId ? <Badge tone="success">{t("usesApp")}</Badge> : null}
            </div>
          </Link>
        );
      })}
      {list.length === 0 ? <p className="px-4 py-6 text-center text-sm text-muted">{t("noneFound")}</p> : null}
    </Card>
  );
}

async function PageBody({ params, searchParams }: PageProps<"/[locale]/s/[storeId]/customers">) {
  const { storeId } = await params;
  const [q, t, tm] = await Promise.all([searchParams.then((s) => String(s.q ?? "")), getTranslations("customers"), getTranslations("more")]);
  return (
    <div className="grid gap-4">
      <BackLink href={`/s/${storeId}/more`}>{tm("title")}</BackLink>
      <PageHeader title={t("title")} subtitle={t("subtitle")} action={<LinkButton href={`/s/${storeId}/customers/new`} size="sm">+ {t("customer")}</LinkButton>} />
      <form>
        <input
          name="q"
          defaultValue={q}
          placeholder={t("searchPlaceholder")}
          className="h-11 w-full rounded-xl border border-border bg-surface px-3 outline-none focus:border-brand"
        />
      </form>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Customers storeId={storeId} q={q} />
      </Suspense>
    </div>
  );
}

// searchParams are request data: read them inside <Suspense> (Cache Components).
export default function Page(props: PageProps<"/[locale]/s/[storeId]/customers">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
