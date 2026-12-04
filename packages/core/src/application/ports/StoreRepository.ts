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
}

export interface UpdateStoreInput {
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
  defaultPaymentTermDays: number;
  defaultDeliveryFeeCents: number;
}

export interface StoreRepository {
  /** Lojas das quais o usuário atual é membro. */
  listMine(): Promise<Store[]>;
  findById(id: string): Promise<Store | null>;
  isSlugTaken(slug: string): Promise<boolean>;
  create(input: CreateStoreInput): Promise<Store>;
  update(id: string, input: UpdateStoreInput): Promise<Store>;
}
