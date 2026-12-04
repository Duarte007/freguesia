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
