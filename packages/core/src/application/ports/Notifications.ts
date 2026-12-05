import type { UserLocale } from "../../domain/entities/User";
export interface OutboxEvent {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  attempts: number;
}

export interface OutboxRepository {
  /** Takes up to `limit` due events and marks them as processing. */
  claim(limit: number): Promise<OutboxEvent[]>;
  markDone(id: string): Promise<void>;
  /** retryAt = null gives up (status failed). */
  markFailed(id: string, error: string, retryAt: string | null): Promise<void>;
}

/** Everything a notification about an invoice needs (loaded with the service role). */
export interface InvoiceNotificationContext {
  storeName: string;
  /** Users to reach by push (null when unknown, e.g. a customer without an account). */
  ownerUserId: string | null;
  customerUserId: string | null;
  ownerEmail: string | null;
  customerName: string;
  /** null when the customer has no email or turned email off. */
  customerEmail: string | null;
  invoiceNumber: number;
  periodMonth: string;
  totalCents: number;
  balanceCents: number;
  dueDate: string;
  payment: { amountCents: number; paidOn: string; rejectionReason: string | null } | null;
  customerInvoiceUrl: string;
  ownerInvoiceUrl: string;
  /** Language of each recipient ("pt" for a customer without an account). */
  ownerLocale: UserLocale;
  customerLocale: UserLocale;
}

export interface NotificationContextLoader {
  load(invoiceId: string, paymentId: string | null): Promise<InvoiceNotificationContext | null>;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

/** Everything a notification about an app order needs (loaded with the service role). */
export interface OrderNotificationContext {
  storeName: string;
  ownerUserId: string | null;
  customerUserId: string | null;
  ownerEmail: string | null;
  customerName: string;
  /** null when the customer has no email or turned email off. */
  customerEmail: string | null;
  totalCents: number;
  /** "2× Marmita P, 1× Suco" */
  itemsSummary: string;
  requestedFor: string | null;
  notes: string | null;
  rejectionReason: string | null;
  customerOrdersUrl: string;
  ownerOrdersUrl: string;
  ownerLocale: UserLocale;
  customerLocale: UserLocale;
}

export interface OrderNotificationContextLoader {
  load(orderId: string): Promise<OrderNotificationContext | null>;
}

/** A notification shown by the operating system (web push). */
export interface PushMessage {
  title: string;
  body: string;
  /** Page opened when the notification is tapped (absolute URL). */
  url: string;
  /** Same tag = replaces the previous notification instead of stacking. */
  tag?: string;
}

export interface PushSender {
  /** Sends to every device of the user; never throws for a single dead device. */
  send(userId: string, message: PushMessage): Promise<void>;
}
