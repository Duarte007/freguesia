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
  PushMessage,
  PushSender,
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
    case "invoice.due_soon":
      if (c.balanceCents > 0)
        toCustomer(
          `${c.storeName}: sua fatura vence ${day(c.dueDate)}`,
          [
            `Olá, ${c.customerName}!`,
            `Lembrete: a fatura nº ${c.invoiceNumber} (${month(c.periodMonth)}) vence em ${day(c.dueDate)}.`,
            `Falta pagar: ${brl(c.balanceCents)}.`,
            "Na fatura você copia o Pix e envia o comprovante. Se já pagou, é só enviar o comprovante por lá.",
          ],
          "Pagar fatura",
        );
      break;
    case "invoice.overdue":
      if (c.balanceCents > 0)
        toCustomer(
          `${c.storeName}: fatura nº ${c.invoiceNumber} vencida`,
          [
            `Olá, ${c.customerName}.`,
            `A fatura nº ${c.invoiceNumber} (${month(c.periodMonth)}) venceu em ${day(c.dueDate)} e ainda falta pagar ${brl(c.balanceCents)}.`,
            "Se já pagou, envie o comprovante pela fatura. Qualquer dúvida, fale com a loja.",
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

type Push = { userId: string; message: PushMessage };

/** Push notifications for invoice events (short; the email carries the details). Exported for tests. */
export function buildInvoicePushes(type: string, c: InvoiceNotificationContext, invoiceId?: string): Push[] {
  const out: Push[] = [];
  // invoice numbers restart per store: the id keeps tags from different stores apart
  const tag = `invoice-${invoiceId ?? `${c.storeName}-${c.invoiceNumber}`}`;
  const toCustomer = (title: string, body: string) => {
    if (c.customerUserId) out.push({ userId: c.customerUserId, message: { title, body, url: c.customerInvoiceUrl, tag } });
  };
  const toOwner = (title: string, body: string) => {
    if (c.ownerUserId) out.push({ userId: c.ownerUserId, message: { title, body, url: c.ownerInvoiceUrl, tag } });
  };
  switch (type) {
    case "invoice.issued":
      toCustomer(`Fatura de ${month(c.periodMonth)} chegou`, `${c.storeName}: ${brl(c.totalCents)}, vence ${day(c.dueDate)}.`);
      break;
    case "invoice.due_soon":
      if (c.balanceCents > 0) toCustomer(`Fatura vence ${day(c.dueDate)}`, `${c.storeName}: falta pagar ${brl(c.balanceCents)}.`);
      break;
    case "invoice.overdue":
      if (c.balanceCents > 0) toCustomer("Fatura vencida", `${c.storeName}: a fatura nº ${c.invoiceNumber} venceu em ${day(c.dueDate)}. Falta ${brl(c.balanceCents)}.`);
      break;
    case "payment.reported":
      if (c.payment) toOwner("Pagamento informado", `${c.customerName} enviou ${brl(c.payment.amountCents)}. Confira e confirme.`);
      break;
    case "payment.rejected":
      if (c.payment) toCustomer("Pagamento não confirmado", `${c.storeName}: ${c.payment.rejectionReason ?? "veja o motivo na fatura"}.`);
      break;
    case "invoice.paid":
      toCustomer("Fatura quitada", `${c.storeName} recebeu o pagamento da fatura nº ${c.invoiceNumber}. Obrigado!`);
      toOwner("Fatura quitada", `${c.customerName} quitou a fatura nº ${c.invoiceNumber} (${brl(c.totalCents)}).`);
      break;
  }
  return out;
}

/** Push notifications for app orders. Exported for tests. */
export function buildOrderPushes(type: string, c: OrderNotificationContext, orderId?: string): Push[] {
  const when = c.requestedFor ? ` para ${day(c.requestedFor)}` : "";
  switch (type) {
    case "order.placed":
      return c.ownerUserId
        ? [{ userId: c.ownerUserId, message: { title: `Novo pedido: ${brl(c.totalCents)}`, body: `${c.customerName}${when}: ${c.itemsSummary}`, url: c.ownerOrdersUrl, tag: orderId ? `order-${orderId}` : undefined } }]
        : [];
    case "order.confirmed":
      return c.customerUserId
        ? [{ userId: c.customerUserId, message: { title: `${c.storeName} aceitou seu pedido`, body: `${c.itemsSummary}${when}. Total ${brl(c.totalCents)}.`, url: c.customerOrdersUrl } }]
        : [];
    case "order.rejected":
      return c.customerUserId
        ? [{ userId: c.customerUserId, message: { title: `${c.storeName} recusou seu pedido`, body: c.rejectionReason ?? c.itemsSummary, url: c.customerOrdersUrl } }]
        : [];
  }
  return [];
}

/** Push is best effort: a failure there must not resend the emails of the event (retries). */
async function sendPushes(push: PushSender | null, pushes: Push[]): Promise<void> {
  if (!push) return;
  for (const p of pushes) {
    try {
      await push.send(p.userId, p.message);
    } catch {
      // senders log their own failures; the email already went out
    }
  }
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
    private readonly push: PushSender | null = null,
  ) {}

  async execute(e: OutboxEvent): Promise<void> {
    const orderId = typeof e.payload.order_id === "string" ? e.payload.order_id : null;
    if (!orderId) return;
    const ctx = await this.contexts.load(orderId);
    if (!ctx) return;
    // pushes go first and only once: a failing email (retried later) must not hold them back
    if (e.attempts === 0) await sendPushes(this.push, buildOrderPushes(e.type, ctx, orderId));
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
    private readonly push: PushSender | null = null,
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
    if (e.attempts === 0) await sendPushes(this.push, buildInvoicePushes(e.type, ctx, invoiceId));
    for (const m of buildEmails(e.type, ctx)) await this.email.send(m);
  }
}
