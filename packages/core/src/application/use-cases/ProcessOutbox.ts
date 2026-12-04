import { Money } from "../../domain/value-objects/Money";
import { DateTime } from "../../shared/date";
import type {
  EmailMessage,
  EmailSender,
  InvoiceNotificationContext,
  NotificationContextLoader,
  OrderNotificationContext,
  OrderNotificationContextLoader,
  OutboxEvent,
  OutboxRepository,
} from "../ports/Notifications";

const MAX_ATTEMPTS = 5;
const brl = (cents: number) => Money.fromCents(cents).format();
const day = (iso: string) => DateTime.parse(iso).format("DD/MM/YYYY");
const month = (ym: string) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`;

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function message(to: string, subject: string, lines: string[], link: { url: string; label: string }): EmailMessage {
  const text = [...lines, "", `${link.label}: ${link.url}`, "", "Freguesia"].join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1f1b16">${lines
    .map((l) => `<p style="margin:0 0 12px">${escape(l)}</p>`)
    .join("")}<p style="margin:20px 0"><a href="${escape(link.url)}" style="background:#c2410c;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">${escape(
    link.label,
  )}</a></p><p style="color:#8a8178;font-size:13px">Freguesia</p></div>`;
  return { to, subject, text, html };
}

/** Builds the emails for one event (Portuguese, user-facing). Exported for tests. */
export function buildEmails(type: string, c: InvoiceNotificationContext): EmailMessage[] {
  const out: EmailMessage[] = [];
  const toCustomer = (subject: string, lines: string[], label: string) => {
    if (c.customerEmail) out.push(message(c.customerEmail, subject, lines, { url: c.customerInvoiceUrl, label }));
  };
  const toOwner = (subject: string, lines: string[], label: string) => {
    if (c.ownerEmail) out.push(message(c.ownerEmail, subject, lines, { url: c.ownerInvoiceUrl, label }));
  };
  switch (type) {
    case "invoice.issued":
      toCustomer(
        `${c.storeName}: sua fatura de ${month(c.periodMonth)} chegou`,
        [
          `Olá, ${c.customerName}!`,
          `A ${c.storeName} fechou sua fatura nº ${c.invoiceNumber}, referente a ${month(c.periodMonth)}.`,
          `Total: ${brl(c.totalCents)}. Vencimento: ${day(c.dueDate)}.`,
          "Na fatura você vê os itens, copia o Pix e envia o comprovante.",
        ],
        "Ver fatura",
      );
      break;
    case "payment.reported":
      if (c.payment)
        toOwner(
          `${c.customerName} informou um pagamento de ${brl(c.payment.amountCents)}`,
          [
            `${c.customerName} enviou o comprovante de ${brl(c.payment.amountCents)} (pago em ${day(c.payment.paidOn)}) da fatura nº ${c.invoiceNumber}.`,
            "Confira o comprovante e confirme ou recuse o pagamento.",
          ],
          "Revisar pagamento",
        );
      break;
    case "payment.rejected":
      if (c.payment)
        toCustomer(
          `${c.storeName}: pagamento não confirmado`,
          [
            `Olá, ${c.customerName}.`,
            `A ${c.storeName} não confirmou o pagamento de ${brl(c.payment.amountCents)} da fatura nº ${c.invoiceNumber}.`,
            `Motivo: ${c.payment.rejectionReason ?? "não informado"}.`,
            `Saldo em aberto: ${brl(c.balanceCents)}.`,
          ],
          "Ver fatura",
        );
      break;
    case "invoice.paid":
      toCustomer(
        `${c.storeName}: fatura nº ${c.invoiceNumber} quitada`,
        [`Olá, ${c.customerName}!`, `Recebemos o pagamento da fatura nº ${c.invoiceNumber} (${brl(c.totalCents)}). Obrigado!`],
        "Ver fatura",
      );
      toOwner(
        `Fatura nº ${c.invoiceNumber} de ${c.customerName} quitada`,
        [`A fatura nº ${c.invoiceNumber} de ${c.customerName} (${brl(c.totalCents)}) está paga.`],
        "Ver fatura",
      );
      break;
  }
  return out;
}

/** Emails for app orders (Portuguese, user-facing). Exported for tests. */
export function buildOrderEmails(type: string, c: OrderNotificationContext): EmailMessage[] {
  const out: EmailMessage[] = [];
  const when = c.requestedFor ? ` para ${day(c.requestedFor)}` : "";
  switch (type) {
    case "order.placed":
      if (c.ownerEmail)
        out.push(
          message(
            c.ownerEmail,
            `Novo pedido de ${c.customerName}: ${brl(c.totalCents)}`,
            [
              `${c.customerName} fez um pedido pelo app${when}.`,
              `${c.itemsSummary}. Total: ${brl(c.totalCents)}.`,
              ...(c.notes ? [`Observação: ${c.notes}`] : []),
              "Aceite ou recuse o pedido no app.",
            ],
            { url: c.ownerOrdersUrl, label: "Ver pedido" },
          ),
        );
      break;
    case "order.confirmed":
      if (c.customerEmail)
        out.push(
          message(
            c.customerEmail,
            `${c.storeName} aceitou seu pedido`,
            [`Olá, ${c.customerName}!`, `A ${c.storeName} aceitou seu pedido${when}: ${c.itemsSummary}.`, `Total: ${brl(c.totalCents)}. Ele entra na sua fatura do mês.`],
            { url: c.customerOrdersUrl, label: "Ver meus pedidos" },
          ),
        );
      break;
    case "order.rejected":
      if (c.customerEmail)
        out.push(
          message(
            c.customerEmail,
            `${c.storeName} não pôde aceitar seu pedido`,
            [`Olá, ${c.customerName}.`, `A ${c.storeName} recusou seu pedido${when}: ${c.itemsSummary}.`, `Motivo: ${c.rejectionReason ?? "não informado"}.`],
            { url: c.customerOrdersUrl, label: "Ver meus pedidos" },
          ),
        );
      break;
  }
  return out;
}

/** Sends the emails of an order event ("order.placed", "order.confirmed", "order.rejected"). */
export class NotifyOrder {
  constructor(
    private readonly contexts: OrderNotificationContextLoader,
    private readonly email: EmailSender,
  ) {}

  async execute(e: OutboxEvent): Promise<void> {
    const orderId = typeof e.payload.order_id === "string" ? e.payload.order_id : null;
    if (!orderId) return;
    const ctx = await this.contexts.load(orderId);
    if (!ctx) return;
    for (const m of buildOrderEmails(e.type, ctx)) await this.email.send(m);
  }
}

/** Delivers pending outbox events (at-least-once; retries with backoff): emails and background jobs. */
export class ProcessOutbox {
  constructor(
    private readonly outbox: OutboxRepository,
    private readonly contexts: NotificationContextLoader,
    private readonly email: EmailSender,
    /** Jobs that are not emails, by event type (e.g. "receipt.validate"). */
    private readonly handlers: Record<string, (event: OutboxEvent) => Promise<void>> = {},
  ) {}

  async execute(limit = 20): Promise<{ done: number; failed: number }> {
    const events = await this.outbox.claim(limit);
    let done = 0;
    let failed = 0;
    for (const e of events) {
      try {
        await this.deliver(e);
        await this.outbox.markDone(e.id);
        done++;
      } catch (error) {
        failed++;
        const attempts = e.attempts + 1;
        const retryAt = attempts >= MAX_ATTEMPTS ? null : DateTime.now().addHours(2 ** (attempts - 1) / 4).toISO();
        await this.outbox.markFailed(e.id, error instanceof Error ? error.message : String(error), retryAt);
      }
    }
    return { done, failed };
  }

  private async deliver(e: OutboxEvent): Promise<void> {
    const handler = this.handlers[e.type];
    if (handler) return handler(e);
    const invoiceId = typeof e.payload.invoice_id === "string" ? e.payload.invoice_id : null;
    if (!invoiceId) return; // unknown shape: nothing to send
    const paymentId = typeof e.payload.payment_id === "string" ? e.payload.payment_id : null;
    const ctx = await this.contexts.load(invoiceId, paymentId);
    if (!ctx) return;
    for (const m of buildEmails(e.type, ctx)) await this.email.send(m);
  }
}
