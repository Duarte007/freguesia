import type { OpeningHours } from "../../domain/storefront/Storefront";
import type { PixKeyType, Store, StoreVisibility } from "../../domain/entities/Store";

export interface CreateStoreInput {
  ownerUserId: string;
  slug: string;
  name: string;
  description: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  visibility: StoreVisibility;
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
  pixReceiverName: string | null;
  pixReceiverCity: string | null;
}

export interface UpdateStoreInput {
  name: string;
  description: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  visibility: StoreVisibility;
  cuisineTags: string[];
  brandColor: string | null;
  openingHours: OpeningHours | null;
  acceptsCustomerOrders: boolean;
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
  pixReceiverName: string | null;
  pixReceiverCity: string | null;
  defaultPaymentTermDays: number;
  defaultDeliveryFeeCents: number;
  autoConfirmReceipts: boolean;
  sendPaymentReminders: boolean;
  autoCloseMonth: boolean;
}

export interface StoreRepository {
  /** Stores the current user is a member of. */
  listMine(): Promise<Store[]>;
  /** Every store the current user may read (RLS decides): for the super admin, all stores. Newest first. */
  listReadable(limit: number): Promise<Store[]>;
  findById(id: string): Promise<Store | null>;
  isSlugTaken(slug: string): Promise<boolean>;
  create(input: CreateStoreInput): Promise<Store>;
  update(id: string, input: UpdateStoreInput): Promise<Store>;
}
