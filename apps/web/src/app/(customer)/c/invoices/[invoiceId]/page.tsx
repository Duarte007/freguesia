import { DateTime, acceptsPayment, buildPixPayload, invoiceBalanceCents } from "@freguesia/core";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { Suspense } from "react";
import { Badge, Card } from "@/components/ui/card";
import { brl, centsToInput, dateBr, dateTimeBr } from "@/lib/format";
import { INVOICE_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, monthLabel } from "@/lib/invoice";
import { requireArea } from "@/server/auth";
import { receipts } from "@/server/container";
import { CopyPix, ReportPayment } from "./report-payment";
import { BackLink } from "@/components/ui/back-link";
import { FlashProvider } from "@/components/ui/flash";

export const metadata = { title: "Fatura" };

/** null when the store's Pix data can't form a valid code (the page then asks to arrange payment). */
async function pixFor(input: Parameters<typeof buildPixPayload>[0]): Promise<{ code: string; svg: string } | null> {
  try {
    const code = buildPixPayload(input);
    return { code, svg: await QRCode.toString(code, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) };
  } catch (e) {
    console.error("pix", e);
    return null;
  }
}

async function Detail({ invoiceId }: { invoiceId: string }) {
  const ctx = await requireArea("customer");
  // RLS: a customer only finds their own invoices
  const invoice = await ctx.invoices.findById(invoiceId);
  if (!invoice) notFound();
  const [orders, payments, info, accounts, myStores] = await Promise.all([
    ctx.sales.list({ invoiceId, limit: 500 }),
    ctx.invoices.payments(invoiceId),
    ctx.invoices.paymentInfo(invoiceId),
    ctx.customers.myAccounts(),
    ctx.user.platformRole === "customer" ? Promise.resolve([]) : ctx.stores.listMine(),
  ]);
  // Store staff and the super admin can read the invoice too, but this is the customer's screen:
  // send them to the store view of it. Only them: a customer whose store was deleted keeps this page.
  const isCustomer = accounts.some((a) => a.storeCustomerId === invoice.storeCustomerId);
  const isStaff = ctx.user.platformRole === "super_admin" || myStores.some((s) => s.id === invoice.storeId);
  if (!isCustomer && isStaff) redirect(`/s/${invoice.storeId}/invoices/${invoiceId}`);
  const storage = receipts();
  const paymentsWithUrls = await Promise.all(
    payments.map(async (p) => ({ ...p, receiptUrl: p.receiptPath ? await storage.signedUrl(p.receiptPath) : null })),
  );
  const balance = invoiceBalanceCents(invoice);
  const reported = payments.filter((p) => p.status === "reported").reduce((a, p) => a + p.amountCents, 0);
  const toPay = Math.max(balance - reported, 0);
  const st = INVOICE_STATUS[invoice.status];
  const canPay = acceptsPayment(invoice.status) && toPay > 0;

  let pix: { code: string; svg: string } | null = null;
  if (canPay && info?.pixKey && info.pixKeyType && info.pixReceiverName && info.pixReceiverCity) {
    pix = await pixFor({
      keyType: info.pixKeyType,
      key: info.pixKey,
      receiverName: info.pixReceiverName,
      receiverCity: info.pixReceiverCity,
      amountCents: toPay,
      txid: `FAT${invoice.number}`,
    });
  }

  return (
    <div className="grid gap-5">
      <FlashProvider>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{info?.storeName ?? "Fatura"}</h1>
            <p className="text-sm text-muted">
              Fatura de {monthLabel(invoice.periodMonth)} · nº {invoice.number}
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap">
            <Badge tone={st.tone}>{st.label}</Badge>
          </span>
        </div>

        <Card className="grid gap-2 bg-brand-soft">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted">{invoice.status === "paid" ? "Total pago" : "Valor a pagar"}</span>
            <span className="text-3xl font-semibold">{brl(invoice.status === "paid" ? invoice.totalCents : balance)}</span>
          </div>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">Compras ({orders.length})</dt>
            <dd>{brl(invoice.ordersTotalCents)}</dd>
            {invoice.adjustmentCents !== 0 ? (
              <>
                <dt className="text-muted">
                  {invoice.adjustmentCents < 0 ? "Desconto" : "Acréscimo"}
                  {invoice.adjustmentReason ? ` (${invoice.adjustmentReason})` : ""}
                </dt>
                <dd>{brl(invoice.adjustmentCents)}</dd>
              </>
            ) : null}
            {invoice.paidCents > 0 ? (
              <>
                <dt className="text-muted">Já pago</dt>
                <dd>{brl(invoice.paidCents)}</dd>
              </>
            ) : null}
            <dt className="text-muted">Vencimento</dt>
            <dd className={invoice.status === "overdue" ? "font-medium text-danger" : ""}>{dateBr(invoice.dueDate)}</dd>
          </dl>
        </Card>

        {reported > 0 && invoice.status !== "paid" ? (
          <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand">
            Você informou {brl(reported)}. A loja ainda vai confirmar.
          </p>
        ) : null}

        {pix ? (
          <Card className="grid justify-items-center gap-3 text-center">
            <h2 className="font-semibold">Pague com Pix</h2>
            <div
              className="size-56 rounded-xl bg-white p-2 [&>svg]:size-full"
              role="img"
              aria-label="QR Code Pix"
              dangerouslySetInnerHTML={{ __html: pix.svg }}
            />
            <p className="text-sm text-muted">
              {brl(toPay)} para {info?.pixReceiverName}. Abra o app do banco e leia o QR Code, ou copie o código.
            </p>
            <CopyPix code={pix.code} />
            <details className="w-full text-left">
              <summary className="cursor-pointer text-xs text-muted">Ver código Pix copia e cola</summary>
              <p className="mt-2 break-all rounded-lg bg-foreground/5 p-2 font-mono text-xs">{pix.code}</p>
            </details>
          </Card>
        ) : canPay ? (
          <p className="rounded-xl border border-border px-3 py-2 text-sm text-muted">
            A loja ainda não tem um Pix válido cadastrado. Combine o pagamento com ela.
          </p>
        ) : null}

        {canPay ? <ReportPayment invoiceId={invoice.id} balance={centsToInput(toPay)} today={DateTime.now().toDateString()} /> : null}

        {paymentsWithUrls.length > 0 ? (
          <section className="grid gap-2">
            <h2 className="font-semibold">Pagamentos</h2>
            <Card className="divide-y divide-border p-0">
              {paymentsWithUrls.map((p) => (
                <div key={p.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="w-0 min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {PAYMENT_METHOD[p.method]} · {dateBr(p.paidOn)}
                    </p>
                    {p.rejectionReason ? <p className="text-xs text-danger">Motivo: {p.rejectionReason}</p> : null}
                    {p.receiptUrl ? (
                      <a href={p.receiptUrl} target="_blank" rel="noreferrer" className="text-xs text-brand underline">
                        Comprovante
                      </a>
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
          <h2 className="font-semibold">Compras da fatura</h2>
          <Card className="divide-y divide-border p-0">
            {orders.map((o) => (
              <div key={o.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="w-0 min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {o.items.map((i) => `${i.quantity}× ${i.productName}${i.variantName !== "Único" ? ` ${i.variantName}` : ""}`).join(", ")}
                  </p>
                  <p className="text-xs text-muted">{dateTimeBr(o.orderedAt)}</p>
                </div>
                <span className="font-semibold">{brl(o.totalCents)}</span>
              </div>
            ))}
          </Card>
        </section>
      </FlashProvider>
    </div>
  );
}

async function PageBody({ params }: PageProps<"/c/invoices/[invoiceId]">) {
  const { invoiceId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) notFound();
  return <Detail invoiceId={invoiceId} />;
}

export default function Page(props: PageProps<"/c/invoices/[invoiceId]">) {
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <BackLink href="/c">Minhas compras</BackLink>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-foreground/5" />}>
        <PageBody {...props} />
      </Suspense>
    </main>
  );
}
