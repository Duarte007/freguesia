import type { Store, StoreVisibility } from "../../domain/entities/Store";
import { normalizePhoneBr } from "../../domain/value-objects/Phone";
import { parsePixSettings, type PixSettings } from "../../domain/value-objects/PixKey";
import { assertSlug, slugify } from "../../domain/value-objects/Slug";
import { DomainError } from "../../shared/result";
import type { User } from "../../domain/entities/User";
import { canAccessArea } from "../../domain/value-objects/PlatformRole";
import type { StoreRepository } from "../ports/StoreRepository";

export interface CreateStoreCommand {
  name: string;
  slug?: string | null;
  description?: string | null;
  phone?: string | null;
  city?: string | null;
  neighborhood?: string | null;
  visibility?: StoreVisibility;
  /** How the store receives Pix. Optional: the owner may skip it and set it up later in the settings. */
  pix?: Partial<PixSettings> | null;
}

/**
 * Creates a store for a store owner (or super admin). Customers cannot create stores: the owner role is
 * chosen when the account is created, or granted later by a super admin. RLS enforces the same rule.
 */
export class CreateStore {
  constructor(private readonly storesAsUser: () => StoreRepository) {}

  async execute(user: User, cmd: CreateStoreCommand): Promise<Store> {
    if (!canAccessArea(user.platformRole, "store"))
      throw new DomainError("forbidden", "Só contas de loja podem criar lojas.");
    const name = cmd.name.trim();
    if (name.length < 2) throw new DomainError("store.name_required", "Informe o nome da loja.");
    const pix = parsePixSettings({
      pixKeyType: cmd.pix?.pixKeyType ?? null,
      pixKey: cmd.pix?.pixKey ?? null,
      pixReceiverName: cmd.pix?.pixReceiverName ?? null,
      pixReceiverCity: cmd.pix?.pixReceiverCity ?? null,
    });
    const stores = this.storesAsUser();
    const base = assertSlug(cmd.slug?.trim() ? cmd.slug.trim() : slugify(name));
    let slug = base;
    for (let i = 2; await stores.isSlugTaken(slug); i++) {
      if (cmd.slug?.trim()) throw new DomainError("store.slug_taken", "Esse endereço já está em uso.");
      slug = `${base}-${i}`;
    }
    return stores.create({
      ownerUserId: user.id,
      slug,
      name,
      description: cmd.description?.trim() || null,
      phone: normalizePhoneBr(cmd.phone),
      city: cmd.city?.trim() || null,
      neighborhood: cmd.neighborhood?.trim() || null,
      visibility: cmd.visibility ?? "customers_only",
      ...pix,
    });
  }
}
