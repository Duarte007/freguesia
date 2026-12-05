import type { OpeningHours } from "../storefront/Storefront";

export type StoreVisibility = "public" | "customers_only";
export type StoreStatus = "active" | "suspended";
export type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "random";

export interface Store {
  id: string;
  ownerUserId: string;
  slug: string;
  name: string;
  description: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  visibility: StoreVisibility;
  cuisineTags: string[];
  brandColor: string | null;
  openingHours: OpeningHours | null;
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
  pixReceiverName: string | null;
  pixReceiverCity: string | null;
  defaultPaymentTermDays: number;
  defaultDeliveryFeeCents: number;
  acceptsCustomerOrders: boolean;
  /** Confirm customer payments by itself when the receipt passes every check. */
  autoConfirmReceipts: boolean;
  /** Email/push the customer 3 days before the due date and weekly while overdue. */
  sendPaymentReminders: boolean;
  /** Close last month's invoices for everyone on the 1st, by itself. */
  autoCloseMonth: boolean;
  /** A suspended store is hidden from the storefront and takes no new sales (billing still works). */
  status: StoreStatus;
  suspendedReason: string | null;
}
