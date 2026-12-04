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

export interface CustomerRepository {
  list(storeId: string): Promise<StoreCustomer[]>;
  findById(id: string): Promise<StoreCustomer | null>;
  save(input: SaveCustomerInput): Promise<StoreCustomer>;
  softDelete(id: string): Promise<void>;
  balances(storeId: string): Promise<CustomerBalance[]>;
  /** Customer records of the current user (across all stores). */
  listMine(): Promise<Array<StoreCustomer & { storeName: string; storeSlug: string }>>;
  /** null when the token does not exist. */
  previewInvite(token: string): Promise<InvitePreview | null>;
  /** Links the current user to the invited customer record. Returns the store id. */
  acceptInvite(token: string): Promise<string>;
}
