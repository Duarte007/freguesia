import type { Store, StoreVisibility } from "../../domain/entities/Store";
import { normalizePhoneBr } from "../../domain/value-objects/Phone";
import { assertSlug, slugify } from "../../domain/value-objects/Slug";
import { DomainError } from "../../shared/result";
import type { User } from "../../domain/entities/User";
import type { AuthDirectory } from "../ports/AuthDirectory";
import type { StoreRepository } from "../ports/StoreRepository";
import type { UserRepository } from "../ports/UserRepository";

export interface CreateStoreCommand {
  name: string;
  slug?: string | null;
  description?: string | null;
  phone?: string | null;
  city?: string | null;
  neighborhood?: string | null;
  visibility?: StoreVisibility;
}

/**
 * "Quero vender" (I want to sell): promotes the user to store owner (if needed) and creates the store.
 * Promotion uses the service-role repository; the store is created with the user's token (RLS).
 */
export class BecomeStoreOwner {
  constructor(
    private readonly adminUsers: UserRepository,
    private readonly directory: AuthDirectory,
    private readonly storesAsUser: () => StoreRepository,
  ) {}

  async promote(user: User): Promise<void> {
    if (user.platformRole === "customer") {
      await this.adminUsers.setPlatformRole(user.id, "store_owner");
      await this.directory.setPlatformRole(user.authUserId, "store_owner");
    }
  }

  async createStore(user: User, cmd: CreateStoreCommand): Promise<Store> {
    const name = cmd.name.trim();
    if (name.length < 2) throw new DomainError("store.name_required", "Informe o nome da loja.");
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
    });
  }
}
