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

export interface CustomerRepository {
  list(storeId: string): Promise<StoreCustomer[]>;
  findById(id: string): Promise<StoreCustomer | null>;
  save(input: SaveCustomerInput): Promise<StoreCustomer>;
  softDelete(id: string): Promise<void>;
  balances(storeId: string): Promise<CustomerBalance[]>;
  /** Cadastros de cliente do usuário atual (em todas as lojas). */
  listMine(): Promise<Array<StoreCustomer & { storeName: string; storeSlug: string }>>;
}
