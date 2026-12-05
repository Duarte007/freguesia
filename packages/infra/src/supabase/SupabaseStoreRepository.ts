import { parseOpeningHours } from "@freguesia/core";
import type { CreateStoreInput, PixKeyType, Store, StoreRepository, StoreStatus, StoreVisibility, UpdateStoreInput } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check, checkOne } from "./errors";

interface StoreRow {
  id: string;
  owner_user_id: string;
  slug: string;
  name: string;
  description: string | null;
  phone: string | null;
  city: string | null;
  neighborhood: string | null;
  visibility: StoreVisibility;
  cuisine_tags: string[] | null;
  brand_color: string | null;
  opening_hours: unknown;
  pix_key_type: PixKeyType | null;
  pix_key: string | null;
  pix_receiver_name: string | null;
  pix_receiver_city: string | null;
  default_payment_term_days: number;
  default_delivery_fee_cents: number;
  accepts_customer_orders: boolean;
  auto_confirm_receipts: boolean;
  send_payment_reminders: boolean;
  auto_close_month: boolean;
  status: StoreStatus;
  /** readable only by members and admins (RLS); null for everyone else */
  suspension: { reason: string } | null;
}

const COLS =
  "id, owner_user_id, slug, name, description, phone, city, neighborhood, visibility, cuisine_tags, brand_color, opening_hours, pix_key_type, pix_key, pix_receiver_name, pix_receiver_city, default_payment_term_days, default_delivery_fee_cents, accepts_customer_orders, auto_confirm_receipts, send_payment_reminders, auto_close_month, status, suspension:store_suspensions(reason)";

const toStore = (r: StoreRow): Store => ({
  id: r.id,
  ownerUserId: r.owner_user_id,
  slug: r.slug,
  name: r.name,
  description: r.description,
  phone: r.phone,
  city: r.city,
  neighborhood: r.neighborhood,
  visibility: r.visibility,
  cuisineTags: r.cuisine_tags ?? [],
  brandColor: r.brand_color,
  openingHours: parseOpeningHours(r.opening_hours),
  pixKeyType: r.pix_key_type,
  pixKey: r.pix_key,
  pixReceiverName: r.pix_receiver_name,
  pixReceiverCity: r.pix_receiver_city,
  defaultPaymentTermDays: r.default_payment_term_days,
  defaultDeliveryFeeCents: r.default_delivery_fee_cents,
  acceptsCustomerOrders: r.accepts_customer_orders,
  autoConfirmReceipts: r.auto_confirm_receipts,
  sendPaymentReminders: r.send_payment_reminders,
  autoCloseMonth: r.auto_close_month,
  status: r.status,
  suspendedReason: r.status === "suspended" ? (r.suspension?.reason ?? null) : null,
});

export class SupabaseStoreRepository implements StoreRepository {
  constructor(
    private readonly db: SupabaseClient,
    private readonly currentUserId: () => Promise<string | null>,
  ) {}

  async listMine(): Promise<Store[]> {
    const uid = await this.currentUserId();
    if (!uid) return [];
    const rows = check(
      await this.db
        .from("stores")
        .select(`${COLS}, store_members!inner(user_id)`)
        .eq("store_members.user_id", uid)
        .is("deleted_at", null)
        .order("created_at"),
    ) as unknown as StoreRow[];
    return rows.map(toStore);
  }

  async listReadable(limit: number): Promise<Store[]> {
    const rows = check(
      await this.db.from("stores").select(COLS).is("deleted_at", null).order("created_at", { ascending: false }).limit(limit),
    ) as unknown as StoreRow[];
    return rows.map(toStore);
  }

  async findById(id: string): Promise<Store | null> {
    const row = check(await this.db.from("stores").select(COLS).eq("id", id).is("deleted_at", null).maybeSingle<StoreRow>());
    return row ? toStore(row) : null;
  }

  async isSlugTaken(slug: string): Promise<boolean> {
    // slugs are globally unique; the function bypasses RLS to see other owners' private stores
    const taken = check(await this.db.rpc("is_store_slug_taken", { p_slug: slug }));
    return Boolean(taken);
  }

  async create(input: CreateStoreInput): Promise<Store> {
    const row = checkOne(
      await this.db
        .from("stores")
        .insert({
          owner_user_id: input.ownerUserId,
          slug: input.slug,
          name: input.name,
          description: input.description,
          phone: input.phone,
          city: input.city,
          neighborhood: input.neighborhood,
          visibility: input.visibility,
          pix_key_type: input.pixKeyType,
          pix_key: input.pixKey,
          pix_receiver_name: input.pixReceiverName,
          pix_receiver_city: input.pixReceiverCity,
        })
        .select(COLS)
        .single<StoreRow>(),
    );
    return toStore(row);
  }

  async update(id: string, input: UpdateStoreInput): Promise<Store> {
    const row = checkOne(
      await this.db
        .from("stores")
        .update({
          name: input.name,
          description: input.description,
          phone: input.phone,
          city: input.city,
          neighborhood: input.neighborhood,
          visibility: input.visibility,
          cuisine_tags: input.cuisineTags,
          brand_color: input.brandColor,
          opening_hours: input.openingHours,
          accepts_customer_orders: input.acceptsCustomerOrders,
          pix_key_type: input.pixKeyType,
          pix_key: input.pixKey,
          pix_receiver_name: input.pixReceiverName,
          pix_receiver_city: input.pixReceiverCity,
          default_payment_term_days: input.defaultPaymentTermDays,
          default_delivery_fee_cents: input.defaultDeliveryFeeCents,
          auto_confirm_receipts: input.autoConfirmReceipts,
          send_payment_reminders: input.sendPaymentReminders,
          auto_close_month: input.autoCloseMonth,
        })
        .eq("id", id)
        .select(COLS)
        .single<StoreRow>(),
    );
    return toStore(row);
  }
}
