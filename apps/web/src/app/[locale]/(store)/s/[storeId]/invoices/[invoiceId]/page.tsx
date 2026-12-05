import { metaTitle } from "@/lib/meta";
import { getLabels } from "@/lib/labels-server";
import { getTranslations } from "next-intl/server";
import { DateTime, isPixReady, acceptsPayment, invoiceBalanceCents, type Payment } from "@freguesia/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderRow } from "@/components/store/order-row";
import { LinkButton } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { brl, centsToInput, dateBr } from "@/lib/format";
import { requireStore } from "@/server/auth";
import { receipts } from "@/server/container";
import { appUrl } from "@/server/env";
import { CancelInvoice, RegisterPayment, ReviewPayment } from "./payment-forms";
import { BackLink } from "@/components/ui/back-link";
import { FlashProvider } from "@/components/ui/flash";
import { ReceiptCheck } from "@/components/store/receipt-check";
import { NoPixWarning } from "@/components/store/no-pix-warning";

export const generateMetadata = metaTitle("invoices", "invoice");

async function withReceiptUrls(payments: Payment[]) {
  const storage = receipts();
  return Promise.all(payments.map(async (p) => ({ ...p, receiptUrl: p.receiptPath ? await storage.signedUrl(p.receiptPath) : null })));
}

async function Detail({ storeId, invoiceId }: { storeId: string; invoiceId: string }) {
  const { ctx, store } = await requireStore(storeId);
  const invoice = await ctx.invoices.findById(invoiceId);
  if (!invoice || invoice.storeId !== storeId) notFound();
  const [orders, rawPayments, customer, t, { INVOICE_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, monthLabel }] = await Promise.all([
    ctx.sales.list({ invoiceId, limit: 500 }),
    ctx.invoices.payments(invoiceId),
    ctx.customers.findById(invoice.storeCustomerId),
    getTranslations("invoices"),
    getLabels(),
  ]);
  const payments = await withReceiptUrls(rawPayments);
  const pending = payments.filter((p) => p.status === "reported");
  const history = payments.filter((p) => p.status !== "reported");
  const balance = invoiceBalanceCents(invoice);
  const st = INVOICE_STATUS[invoice.status];
  const link = `${appUrl().replace(/\/$/, "")}/c/invoices/${invoice.id}`;
  const waText = encodeURIComponent(
    t("whatsappInvoice", {
      name: invoice.customerName,
      month: monthLabel(invoice.periodMonth),
      store: store.name,
      amount: brl(invoice.totalCents),
      date: dateBr(invoice.dueDate),
      link,
    }),
  );

  return (
    <div className="grid gap-5">
      <FlashProvider>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{invoice.customerName}</h1>
            <p className="text-sm text-muted">
              {t("invoiceHeader", { number: invoice.number, month: monthLabel(invoice.periodMonth) })}
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap">
            <Badge tone={st.tone}>{st.label}</Badge>
          </span>
        </div>

        <Card className="grid gap-2 bg-brand-soft">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">
              {invoice.status === "paid" ? t("totalPaid") : invoice.status === "cancelled" ? t("invoiceAmount") : t("stillToReceive")}
            </span>
            <span className={`text-3xl font-semibold ${invoice.status === "cancelled" ? "text-muted line-through" : ""}`}>
              {brl(invoice.status === "paid" || invoice.status === "cancelled" ? invoice.totalCents : balance)}
            </span>
          </div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">{t("salesCountLabel", { count: orders.length })}</dt>
            <dd>{brl(invoice.ordersTotalCents)}</dd>
            {invoice.adjustmentCents !== 0 ? (
              <>
                <dt className="text-muted">
                  {invoice.adjustmentCents < 0 ? t("adjDiscount") : t("adjSurcharge")}
                  {invoice.adjustmentReason ? ` (${invoice.adjustmentReason})` : ""}
                </dt>
                <dd>{brl(invoice.adjustmentCents)}</dd>
              </>
            ) : null}
            <dt className="text-muted">{t("total")}</dt>
            <dd className="font-medium">{brl(invoice.totalCents)}</dd>
            <dt className="text-muted">{t("paid")}</dt>
            <dd>{brl(invoice.paidCents)}</dd>
            <dt className="text-muted">{t("dueDate")}</dt>
            <dd>{dateBr(invoice.dueDate)}</dd>
          </dl>
          {invoice.status === "cancelled" ? (
            <p className="text-sm text-muted">{invoice.cancelReason ? t("canceledWithReason", { reason: invoice.cancelReason }) : t("canceled")}</p>
          ) : null}
        </Card>

        {invoice.status !== "cancelled" ? (
          <div className="grid grid-cols-2 gap-2">
            {customer?.phoneE164 ? (
              <LinkButton href={`https://wa.me/${customer.phoneE164.replace("+", "")}?text=${waText}`} target="_blank">
                {t("sendWhatsapp")}
              </LinkButton>
            ) : (
              <LinkButton href={`/s/${storeId}/customers/${invoice.storeCustomerId}?edit=1`} variant="secondary">
                {t("addWhatsapp")}
              </LinkButton>
            )}
            <LinkButton href={`/s/${storeId}/customers/${invoice.storeCustomerId}`} variant="secondary">
              {t("seeCustomer")}
            </LinkButton>
          </div>
        ) : null}

        {acceptsPayment(invoice.status) && balance - pending.reduce((a, p) => a + p.amountCents, 0) > 0 && !isPixReady(store) ? <NoPixWarning storeId={storeId} issued /> : null}

        {pending.length > 0 ? (
          <section className="grid gap-2">
            <h2 className="font-semibold">{t("reportedByCustomer")}</h2>
            {pending.map((p) => (
              <Card key={p.id} className="grid gap-3 border-brand">
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-semibold">{brl(p.amountCents)}</span>
                  <span className="text-sm text-muted">{t("paidOn", { date: dateBr(p.paidOn) })}</span>
                </div>
                {p.receiptUrl ? (
                  <a href={p.receiptUrl} target="_blank" rel="noreferrer" className="text-sm text-brand underline">
                    {t("seeReceipt")}
                  </a>
                ) : null}
                {p.validation ? <ReceiptCheck validation={p.validation} /> : null}
                <ReviewPayment storeId={storeId} invoiceId={invoice.id} paymentId={p.id} />
              </Card>
            ))}
          </section>
        ) : null}

        {acceptsPayment(invoice.status) && balance > 0 && pending.length === 0 ? (
          <RegisterPayment storeId={storeId} invoiceId={invoice.id} balance={centsToInput(balance)} today={DateTime.now().toDateString()} />
        ) : null}

        {history.length > 0 ? (
          <section className="grid gap-2">
            <h2 className="font-semibold">{t("payments")}</h2>
            <Card className="divide-y divide-border p-0">
              {history.map((p) => (
                <div key={p.id} className={`flex items-start justify-between gap-3 px-4 py-3 ${p.status === "rejected" ? "opacity-70" : ""}`}>
                  <div className="w-0 min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {PAYMENT_METHOD[p.method]} · {dateBr(p.paidOn)}
                    </p>
                    <p className="text-xs text-muted">
                      {p.source === "owner_entry" ? t("byStore") : p.autoConfirmed ? t("byCustomerAuto") : t("byCustomer")}
                      {p.note ? ` · ${p.note}` : ""}
                      {p.rejectionReason ? ` · ${p.rejectionReason}` : ""}
                    </p>
                    {p.receiptUrl ? (
                      <a href={p.receiptUrl} target="_blank" rel="noreferrer" className="text-xs text-brand underline">
                        {t("receipt")}
                      </a>
                    ) : null}
                    {p.validation ? (
                      <div className="mt-2">
                        <ReceiptCheck validation={p.validation} collapsed />
                      </div>
                    ) : null}
                  </div>
                  <div className="grid justify-items-end gap-1">
                    <span className={`font-semibold ${p.status === "rejected" ? "line-through" : ""}`}>{brl(p.amountCents)}</span>
                    <Badge tone={PAYMENT_STATUS[p.status].tone}>{PAYMENT_STATUS[p.status].label}</Badge>
                  </div>
                </div>
              ))}
            </Card>
          </section>
        ) : null}

        <section className="grid gap-2">
          <h2 className="font-semibold">{t("invoiceSales")}</h2>
          {orders.length === 0 ? (
            <p className="text-sm text-muted">{invoice.status === "cancelled" ? t("salesReturned") : t("noSales")}</p>
          ) : (
            <Card className="divide-y divide-border p-0">
              {orders.map((o) => (
                <OrderRow key={o.id} order={o} showCustomer={false} />
              ))}
            </Card>
          )}
        </section>

        {invoice.status !== "cancelled" && invoice.paidCents === 0 ? <CancelInvoice storeId={storeId} invoiceId={invoice.id} /> : null}
      </FlashProvider>
    </div>
  );
}

async function PageBody({ params }: PageProps<"/[locale]/s/[storeId]/invoices/[invoiceId]">) {
  const { storeId, invoiceId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) notFound();
  const t = await getTranslations("invoices");
  return (
    <div className="grid gap-5">
      <BackLink href={`/s/${storeId}/invoices`}>{t("title")}</BackLink>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Detail storeId={storeId} invoiceId={invoiceId} />
      </Suspense>
    </div>
  );
}

export default function Page(props: PageProps<"/[locale]/s/[storeId]/invoices/[invoiceId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
      <PageBody {...props} />
    </Suspense>
  );
}
