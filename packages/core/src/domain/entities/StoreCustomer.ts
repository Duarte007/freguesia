export interface StoreCustomer {
  id: string;
  storeId: string;
  userId: string | null;
  displayName: string;
  email: string | null;
  phoneE164: string | null;
  paymentTermDays: number | null;
  defaultDiscountPercent: number | null;
  notes: string | null;
  inviteToken: string;
}

export interface CustomerBalance {
  storeCustomerId: string;
  unbilledCents: number;
  unbilledOrders: number;
  lastOrderAt: string | null;
}
