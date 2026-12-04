import type { CustomerBalance, StoreCustomer } from "../../domain/entities/StoreCustomer";

export interface SaveCustomerInput {
  id?: string;
  storeId: string;
  displayName: string;
  email: string | null;
  phoneE164: string | null;
  paymentTermDays: number | null;
  defaultDiscountPercent: number | null;
  notes: string | null;
}

export interface InvitePreview {
  storeName: string;
  customerName: string;
  linkedToMe: boolean;
  linkedToOther: boolean;
}

/** A customer's view of their account in one store (never includes the owner's notes). */
export interface CustomerAccount {
  storeCustomerId: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  displayName: string;
  unbilledCents: number;
  unbilledOrders: number;
  lastOrderAt: string | null;
}

export interface CustomerRepository {
  list(storeId: string): Promise<StoreCustomer[]>;
  findById(id: string): Promise<StoreCustomer | null>;
  save(input: SaveCustomerInput): Promise<StoreCustomer>;
  softDelete(id: string): Promise<void>;
  balances(storeId: string): Promise<CustomerBalance[]>;
  /** The current user's customer accounts across all stores. */
  myAccounts(): Promise<CustomerAccount[]>;
  /** null when the token does not exist. */
  previewInvite(token: string): Promise<InvitePreview | null>;
  /** Links the current user to the invited customer record. Returns the store id. */
  acceptInvite(token: string): Promise<string>;
}
