import type { UserLocale } from "../../domain/entities/User";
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

/** "https://app/c/x" -> "https://app/en/c/x" for English readers (Portuguese is the unprefixed default). */
export function localizedUrl(url: string, locale: UserLocale): string {
  if (locale === "pt") return url;
  return url.replace(/^(https?:\/\/[^/]+)(\/|$)/, `$1/${locale}$2`);
}

function message(to: string, subject: string, lines: string[], link: { url: string; label: string }): EmailMessage {
  const text = [...lines, "", `${link.label}: ${link.url}`, "", "Freguesia"].join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1f1b16">${lines
    .map((l) => `<p style="margin:0 0 12px">${escape(l)}</p>`)
    .join("")}<p style="margin:20px 0"><a href="${escape(link.url)}" style="background:#c2410c;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">${escape(
    link.label,
  )}</a></p><p style="color:#8a8178;font-size:13px">Freguesia</p></div>`;
  return { to, subject, text, html };
}

type Mail = { subject: string; lines: string[]; label: string };
type Note = { title: string; body: string };

/** User-facing copy of invoice emails and pushes, per language. */
const INVOICE_COPY = {
  pt: {
    issuedMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: sua fatura de ${month(c.periodMonth)} chegou`,
      lines: [
        `Olá, ${c.customerName}!`,
        `A ${c.storeName} fechou sua fatura nº ${c.invoiceNumber}, referente a ${month(c.periodMonth)}.`,
        `Total: ${brl(c.totalCents)}. Vencimento: ${day(c.dueDate)}.`,
        "Na fatura você vê os itens, copia o Pix e envia o comprovante.",
      ],
      label: "Ver fatura",
    }),
    dueSoonMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: sua fatura vence ${day(c.dueDate)}`,
      lines: [
        `Olá, ${c.customerName}!`,
        `Lembrete: a fatura nº ${c.invoiceNumber} (${month(c.periodMonth)}) vence em ${day(c.dueDate)}.`,
        `Falta pagar: ${brl(c.balanceCents)}.`,
        "Na fatura você copia o Pix e envia o comprovante. Se já pagou, é só enviar o comprovante por lá.",
      ],
      label: "Pagar fatura",
    }),
    overdueMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: fatura nº ${c.invoiceNumber} vencida`,
      lines: [
        `Olá, ${c.customerName}.`,
        `A fatura nº ${c.invoiceNumber} (${month(c.periodMonth)}) venceu em ${day(c.dueDate)} e ainda falta pagar ${brl(c.balanceCents)}.`,
        "Se já pagou, envie o comprovante pela fatura. Qualquer dúvida, fale com a loja.",
      ],
      label: "Ver fatura",
    }),
    reportedMail: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Mail => ({
      subject: `${c.customerName} informou um pagamento de ${brl(p.amountCents)}`,
      lines: [
        `${c.customerName} enviou o comprovante de ${brl(p.amountCents)} (pago em ${day(p.paidOn)}) da fatura nº ${c.invoiceNumber}.`,
        "Confira o comprovante e confirme ou recuse o pagamento.",
      ],
      label: "Revisar pagamento",
    }),
    rejectedMail: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Mail => ({
      subject: `${c.storeName}: pagamento não confirmado`,
      lines: [
        `Olá, ${c.customerName}.`,
        `A ${c.storeName} não confirmou o pagamento de ${brl(p.amountCents)} da fatura nº ${c.invoiceNumber}.`,
        `Motivo: ${p.rejectionReason ?? "não informado"}.`,
        `Saldo em aberto: ${brl(c.balanceCents)}.`,
      ],
      label: "Ver fatura",
    }),
    paidCustomerMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: fatura nº ${c.invoiceNumber} quitada`,
      lines: [`Olá, ${c.customerName}!`, `Recebemos o pagamento da fatura nº ${c.invoiceNumber} (${brl(c.totalCents)}). Obrigado!`],
      label: "Ver fatura",
    }),
    paidOwnerMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `Fatura nº ${c.invoiceNumber} de ${c.customerName} quitada`,
      lines: [`A fatura nº ${c.invoiceNumber} de ${c.customerName} (${brl(c.totalCents)}) está paga.`],
      label: "Ver fatura",
    }),
    issuedPush: (c: InvoiceNotificationContext): Note => ({
      title: `Fatura de ${month(c.periodMonth)} chegou`,
      body: `${c.storeName}: ${brl(c.totalCents)}, vence ${day(c.dueDate)}.`,
    }),
    dueSoonPush: (c: InvoiceNotificationContext): Note => ({ title: `Fatura vence ${day(c.dueDate)}`, body: `${c.storeName}: falta pagar ${brl(c.balanceCents)}.` }),
    overduePush: (c: InvoiceNotificationContext): Note => ({
      title: "Fatura vencida",
      body: `${c.storeName}: a fatura nº ${c.invoiceNumber} venceu em ${day(c.dueDate)}. Falta ${brl(c.balanceCents)}.`,
    }),
    reportedPush: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Note => ({
      title: "Pagamento informado",
      body: `${c.customerName} enviou ${brl(p.amountCents)}. Confira e confirme.`,
    }),
    rejectedPush: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Note => ({
      title: "Pagamento não confirmado",
      body: `${c.storeName}: ${p.rejectionReason ?? "veja o motivo na fatura"}.`,
    }),
    paidCustomerPush: (c: InvoiceNotificationContext): Note => ({
      title: "Fatura quitada",
      body: `${c.storeName} recebeu o pagamento da fatura nº ${c.invoiceNumber}. Obrigado!`,
    }),
    paidOwnerPush: (c: InvoiceNotificationContext): Note => ({
      title: "Fatura quitada",
      body: `${c.customerName} quitou a fatura nº ${c.invoiceNumber} (${brl(c.totalCents)}).`,
    }),
  },
  en: {
    issuedMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: your ${month(c.periodMonth)} invoice is here`,
      lines: [
        `Hi ${c.customerName}!`,
        `${c.storeName} closed your invoice no. ${c.invoiceNumber} for ${month(c.periodMonth)}.`,
        `Total: ${brl(c.totalCents)}. Due date: ${day(c.dueDate)}.`,
        "On the invoice you can see the items, copy the Pix code and send the receipt.",
      ],
      label: "See invoice",
    }),
    dueSoonMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: your invoice is due ${day(c.dueDate)}`,
      lines: [
        `Hi ${c.customerName}!`,
        `Reminder: invoice no. ${c.invoiceNumber} (${month(c.periodMonth)}) is due on ${day(c.dueDate)}.`,
        `Left to pay: ${brl(c.balanceCents)}.`,
        "On the invoice you can copy the Pix code and send the receipt. If you already paid, just send the receipt there.",
      ],
      label: "Pay invoice",
    }),
    overdueMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: invoice no. ${c.invoiceNumber} is overdue`,
      lines: [
        `Hi ${c.customerName}.`,
        `Invoice no. ${c.invoiceNumber} (${month(c.periodMonth)}) was due on ${day(c.dueDate)} and ${brl(c.balanceCents)} is still unpaid.`,
        "If you already paid, send the receipt on the invoice. Any questions, talk to the store.",
      ],
      label: "See invoice",
    }),
    reportedMail: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Mail => ({
      subject: `${c.customerName} reported a payment of ${brl(p.amountCents)}`,
      lines: [
        `${c.customerName} sent the receipt for ${brl(p.amountCents)} (paid on ${day(p.paidOn)}) for invoice no. ${c.invoiceNumber}.`,
        "Check the receipt and confirm or reject the payment.",
      ],
      label: "Review payment",
    }),
    rejectedMail: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Mail => ({
      subject: `${c.storeName}: payment not confirmed`,
      lines: [
        `Hi ${c.customerName}.`,
        `${c.storeName} didn’t confirm the ${brl(p.amountCents)} payment for invoice no. ${c.invoiceNumber}.`,
        `Reason: ${p.rejectionReason ?? "not given"}.`,
        `Open balance: ${brl(c.balanceCents)}.`,
      ],
      label: "See invoice",
    }),
    paidCustomerMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.storeName}: invoice no. ${c.invoiceNumber} paid in full`,
      lines: [`Hi ${c.customerName}!`, `We received the payment for invoice no. ${c.invoiceNumber} (${brl(c.totalCents)}). Thank you!`],
      label: "See invoice",
    }),
    paidOwnerMail: (c: InvoiceNotificationContext): Mail => ({
      subject: `${c.customerName}’s invoice no. ${c.invoiceNumber} paid in full`,
      lines: [`${c.customerName}’s invoice no. ${c.invoiceNumber} (${brl(c.totalCents)}) is paid.`],
      label: "See invoice",
    }),
    issuedPush: (c: InvoiceNotificationContext): Note => ({
      title: `Your ${month(c.periodMonth)} invoice is here`,
      body: `${c.storeName}: ${brl(c.totalCents)}, due ${day(c.dueDate)}.`,
    }),
    dueSoonPush: (c: InvoiceNotificationContext): Note => ({ title: `Invoice due ${day(c.dueDate)}`, body: `${c.storeName}: ${brl(c.balanceCents)} left to pay.` }),
    overduePush: (c: InvoiceNotificationContext): Note => ({
      title: "Invoice overdue",
      body: `${c.storeName}: invoice no. ${c.invoiceNumber} was due on ${day(c.dueDate)}. ${brl(c.balanceCents)} left.`,
    }),
    reportedPush: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Note => ({
      title: "Payment reported",
      body: `${c.customerName} sent ${brl(p.amountCents)}. Check and confirm.`,
    }),
    rejectedPush: (c: InvoiceNotificationContext, p: NonNullable<InvoiceNotificationContext["payment"]>): Note => ({
      title: "Payment not confirmed",
      body: `${c.storeName}: ${p.rejectionReason ?? "see the reason on the invoice"}.`,
    }),
    paidCustomerPush: (c: InvoiceNotificationContext): Note => ({
      title: "Invoice paid",
      body: `${c.storeName} received the payment for invoice no. ${c.invoiceNumber}. Thank you!`,
    }),
    paidOwnerPush: (c: InvoiceNotificationContext): Note => ({
      title: "Invoice paid",
      body: `${c.customerName} paid invoice no. ${c.invoiceNumber} (${brl(c.totalCents)}).`,
    }),
  },
} satisfies Record<UserLocale, unknown>;

/** Builds the emails for one event, each in its recipient's language. Exported for tests. */
export function buildEmails(type: string, c: InvoiceNotificationContext): EmailMessage[] {
  const out: EmailMessage[] = [];
  const cc = INVOICE_COPY[c.customerLocale];
  const oc = INVOICE_COPY[c.ownerLocale];
  const toCustomer = (m: Mail) => {
    if (c.customerEmail) out.push(message(c.customerEmail, m.subject, m.lines, { url: localizedUrl(c.customerInvoiceUrl, c.customerLocale), label: m.label }));
  };
  const toOwner = (m: Mail) => {
    if (c.ownerEmail) out.push(message(c.ownerEmail, m.subject, m.lines, { url: localizedUrl(c.ownerInvoiceUrl, c.ownerLocale), label: m.label }));
  };
  switch (type) {
    case "invoice.issued":
      toCustomer(cc.issuedMail(c));
      break;
    case "invoice.due_soon":
      if (c.balanceCents > 0) toCustomer(cc.dueSoonMail(c));
      break;
    case "invoice.overdue":
      if (c.balanceCents > 0) toCustomer(cc.overdueMail(c));
      break;
    case "payment.reported":
      if (c.payment) toOwner(oc.reportedMail(c, c.payment));
      break;
    case "payment.rejected":
      if (c.payment) toCustomer(cc.rejectedMail(c, c.payment));
      break;
    case "invoice.paid":
      toCustomer(cc.paidCustomerMail(c));
      toOwner(oc.paidOwnerMail(c));
      break;
  }
  return out;
}

type Push = { userId: string; message: PushMessage };

/** Push notifications for invoice events (short; the email carries the details). Exported for tests. */
export function buildInvoicePushes(type: string, c: InvoiceNotificationContext, invoiceId?: string): Push[] {
  const out: Push[] = [];
  const cc = INVOICE_COPY[c.customerLocale];
  const oc = INVOICE_COPY[c.ownerLocale];
  // invoice numbers restart per store: the id keeps tags from different stores apart
  const tag = `invoice-${invoiceId ?? `${c.storeName}-${c.invoiceNumber}`}`;
  const toCustomer = (n: Note) => {
    if (c.customerUserId) out.push({ userId: c.customerUserId, message: { ...n, url: localizedUrl(c.customerInvoiceUrl, c.customerLocale), tag } });
  };
  const toOwner = (n: Note) => {
    if (c.ownerUserId) out.push({ userId: c.ownerUserId, message: { ...n, url: localizedUrl(c.ownerInvoiceUrl, c.ownerLocale), tag } });
  };
  switch (type) {
    case "invoice.issued":
      toCustomer(cc.issuedPush(c));
      break;
    case "invoice.due_soon":
      if (c.balanceCents > 0) toCustomer(cc.dueSoonPush(c));
      break;
    case "invoice.overdue":
      if (c.balanceCents > 0) toCustomer(cc.overduePush(c));
      break;
    case "payment.reported":
      if (c.payment) toOwner(oc.reportedPush(c, c.payment));
      break;
    case "payment.rejected":
      if (c.payment) toCustomer(cc.rejectedPush(c, c.payment));
      break;
    case "invoice.paid":
      toCustomer(cc.paidCustomerPush(c));
      toOwner(oc.paidOwnerPush(c));
      break;
  }
  return out;
}

/** User-facing copy of order emails and pushes, per language. */
const ORDER_COPY = {
  pt: {
    when: (c: OrderNotificationContext) => (c.requestedFor ? ` para ${day(c.requestedFor)}` : ""),
    placedPush: (c: OrderNotificationContext, when: string): Note => ({ title: `Novo pedido: ${brl(c.totalCents)}`, body: `${c.customerName}${when}: ${c.itemsSummary}` }),
    confirmedPush: (c: OrderNotificationContext, when: string): Note => ({
      title: `${c.storeName} aceitou seu pedido`,
      body: `${c.itemsSummary}${when}. Total ${brl(c.totalCents)}.`,
    }),
    rejectedPush: (c: OrderNotificationContext): Note => ({ title: `${c.storeName} recusou seu pedido`, body: c.rejectionReason ?? c.itemsSummary }),
    placedMail: (c: OrderNotificationContext, when: string): Mail => ({
      subject: `Novo pedido de ${c.customerName}: ${brl(c.totalCents)}`,
      lines: [
        `${c.customerName} fez um pedido pelo app${when}.`,
        `${c.itemsSummary}. Total: ${brl(c.totalCents)}.`,
        ...(c.notes ? [`Observação: ${c.notes}`] : []),
        "Aceite ou recuse o pedido no app.",
      ],
      label: "Ver pedido",
    }),
    confirmedMail: (c: OrderNotificationContext, when: string): Mail => ({
      subject: `${c.storeName} aceitou seu pedido`,
      lines: [`Olá, ${c.customerName}!`, `A ${c.storeName} aceitou seu pedido${when}: ${c.itemsSummary}.`, `Total: ${brl(c.totalCents)}. Ele entra na sua fatura do mês.`],
      label: "Ver meus pedidos",
    }),
    rejectedMail: (c: OrderNotificationContext, when: string): Mail => ({
      subject: `${c.storeName} não pôde aceitar seu pedido`,
      lines: [`Olá, ${c.customerName}.`, `A ${c.storeName} recusou seu pedido${when}: ${c.itemsSummary}.`, `Motivo: ${c.rejectionReason ?? "não informado"}.`],
      label: "Ver meus pedidos",
    }),
  },
  en: {
    when: (c: OrderNotificationContext) => (c.requestedFor ? ` for ${day(c.requestedFor)}` : ""),
    placedPush: (c: OrderNotificationContext, when: string): Note => ({ title: `New order: ${brl(c.totalCents)}`, body: `${c.customerName}${when}: ${c.itemsSummary}` }),
    confirmedPush: (c: OrderNotificationContext, when: string): Note => ({
      title: `${c.storeName} accepted your order`,
      body: `${c.itemsSummary}${when}. Total ${brl(c.totalCents)}.`,
    }),
    rejectedPush: (c: OrderNotificationContext): Note => ({ title: `${c.storeName} rejected your order`, body: c.rejectionReason ?? c.itemsSummary }),
    placedMail: (c: OrderNotificationContext, when: string): Mail => ({
      subject: `New order from ${c.customerName}: ${brl(c.totalCents)}`,
      lines: [
        `${c.customerName} placed an order in the app${when}.`,
        `${c.itemsSummary}. Total: ${brl(c.totalCents)}.`,
        ...(c.notes ? [`Note: ${c.notes}`] : []),
        "Accept or reject the order in the app.",
      ],
      label: "See order",
    }),
    confirmedMail: (c: OrderNotificationContext, when: string): Mail => ({
      subject: `${c.storeName} accepted your order`,
      lines: [`Hi ${c.customerName}!`, `${c.storeName} accepted your order${when}: ${c.itemsSummary}.`, `Total: ${brl(c.totalCents)}. It goes on this month’s invoice.`],
      label: "See my orders",
    }),
    rejectedMail: (c: OrderNotificationContext, when: string): Mail => ({
      subject: `${c.storeName} couldn’t accept your order`,
      lines: [`Hi ${c.customerName}.`, `${c.storeName} rejected your order${when}: ${c.itemsSummary}.`, `Reason: ${c.rejectionReason ?? "not given"}.`],
      label: "See my orders",
    }),
  },
} satisfies Record<UserLocale, unknown>;

/** Push notifications for app orders. Exported for tests. */
export function buildOrderPushes(type: string, c: OrderNotificationContext, orderId?: string): Push[] {
  switch (type) {
    case "order.placed": {
      const oc = ORDER_COPY[c.ownerLocale];
      return c.ownerUserId
        ? [{ userId: c.ownerUserId, message: { ...oc.placedPush(c, oc.when(c)), url: localizedUrl(c.ownerOrdersUrl, c.ownerLocale), tag: orderId ? `order-${orderId}` : undefined } }]
        : [];
    }
    case "order.confirmed": {
      const cc = ORDER_COPY[c.customerLocale];
      return c.customerUserId
        ? [{ userId: c.customerUserId, message: { ...cc.confirmedPush(c, cc.when(c)), url: localizedUrl(c.customerOrdersUrl, c.customerLocale) } }]
        : [];
    }
    case "order.rejected": {
      const cc = ORDER_COPY[c.customerLocale];
      return c.customerUserId ? [{ userId: c.customerUserId, message: { ...cc.rejectedPush(c), url: localizedUrl(c.customerOrdersUrl, c.customerLocale) } }] : [];
    }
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

/** Emails for app orders, each in its recipient's language. Exported for tests. */
export function buildOrderEmails(type: string, c: OrderNotificationContext): EmailMessage[] {
  const out: EmailMessage[] = [];
  const toOwner = (m: Mail) => {
    if (c.ownerEmail) out.push(message(c.ownerEmail, m.subject, m.lines, { url: localizedUrl(c.ownerOrdersUrl, c.ownerLocale), label: m.label }));
  };
  const toCustomer = (m: Mail) => {
    if (c.customerEmail) out.push(message(c.customerEmail, m.subject, m.lines, { url: localizedUrl(c.customerOrdersUrl, c.customerLocale), label: m.label }));
  };
  const oc = ORDER_COPY[c.ownerLocale];
  const cc = ORDER_COPY[c.customerLocale];
  switch (type) {
    case "order.placed":
      toOwner(oc.placedMail(c, oc.when(c)));
      break;
    case "order.confirmed":
      toCustomer(cc.confirmedMail(c, cc.when(c)));
      break;
    case "order.rejected":
      toCustomer(cc.rejectedMail(c, cc.when(c)));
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
