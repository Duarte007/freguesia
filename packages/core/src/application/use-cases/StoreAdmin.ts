import { isCuisine, parseOpeningHours } from "../../domain/storefront/Storefront";
import type { Store } from "../../domain/entities/Store";
import { normalizePhoneBr } from "../../domain/value-objects/Phone";
import { parsePixSettings } from "../../domain/value-objects/PixKey";
import { DomainError } from "../../shared/result";
import type { CatalogRepository } from "../ports/CatalogRepository";
import type { CustomerRepository } from "../ports/CustomerRepository";
import type { SalesRepository } from "../ports/SalesRepository";
import type { StoreRepository, UpdateStoreInput } from "../ports/StoreRepository";

/** Small menu commands (pause/resume, soft delete). RLS guarantees store ownership. */
export class ManageCatalog {
  constructor(private readonly catalog: CatalogRepository) {}

  setActive(productId: string, active: boolean): Promise<void> {
    return this.catalog.setProductActive(productId, active);
  }

  remove(productId: string): Promise<void> {
    return this.catalog.softDeleteProduct(productId);
  }
}

export class ManageCustomers {
  constructor(private readonly customers: CustomerRepository) {}

  remove(customerId: string): Promise<void> {
    return this.customers.softDelete(customerId);
  }
}

/** Cancels a sale that is not invoiced yet; the database rejects invoiced or foreign orders. */
export class CancelSale {
  constructor(private readonly sales: SalesRepository) {}

  execute(orderId: string, reason: string | null = null): Promise<void> {
    return this.sales.cancel(orderId, reason?.trim() || null);
  }
}

export type UpdateStoreSettingsCommand = Omit<UpdateStoreInput, "phone"> & { phone: string | null };

export class UpdateStoreSettings {
  constructor(private readonly stores: StoreRepository) {}

  async execute(storeId: string, cmd: UpdateStoreSettingsCommand): Promise<Store> {
    const name = cmd.name.trim();
    if (name.length < 2) throw new DomainError("store.name_required", "Informe o nome da loja.");
    // Pix data saved before the strict checks stays as it is until the owner edits it, so it never blocks other settings
    const current = await this.stores.findById(storeId);
    const unchanged =
      current !== null &&
      (current.pixKeyType ?? null) === (cmd.pixKeyType ?? null) &&
      (current.pixKey ?? "") === (cmd.pixKey?.trim() ?? "") &&
      (current.pixReceiverName ?? "") === (cmd.pixReceiverName?.trim() ?? "") &&
      (current.pixReceiverCity ?? "") === (cmd.pixReceiverCity?.trim() ?? "");
    const pix = unchanged
      ? { pixKeyType: current.pixKeyType, pixKey: current.pixKey, pixReceiverName: current.pixReceiverName, pixReceiverCity: current.pixReceiverCity }
      : parsePixSettings(cmd);
    const term = cmd.defaultPaymentTermDays;
    if (!Number.isInteger(term) || term < 0 || term > 365) {
      throw new DomainError("store.invalid_term", "Prazo entre 0 e 365 dias.");
    }
    if (!Number.isInteger(cmd.defaultDeliveryFeeCents) || cmd.defaultDeliveryFeeCents < 0) {
      throw new DomainError("store.invalid_fee", "Taxa de entrega inválida.");
    }
    if (cmd.brandColor && !/^#[0-9a-f]{6}$/i.test(cmd.brandColor)) {
      throw new DomainError("store.invalid_color", "Cor inválida.");
    }
    return this.stores.update(storeId, {
      ...cmd,
      cuisineTags: [...new Set(cmd.cuisineTags.filter(isCuisine))],
      openingHours: cmd.openingHours ? parseOpeningHours(cmd.openingHours) : null,
      name,
      ...pix,
      phone: normalizePhoneBr(cmd.phone),
    });
  }
}
