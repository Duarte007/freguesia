import type { StoreCustomer } from "../../domain/entities/StoreCustomer";
import { normalizePhoneBr } from "../../domain/value-objects/Phone";
import { DomainError } from "../../shared/result";
import type { CustomerRepository } from "../ports/CustomerRepository";

export interface SaveCustomerCommand {
  id?: string;
  storeId: string;
  displayName: string;
  email?: string | null;
  phone?: string | null;
  paymentTermDays?: number | null;
  defaultDiscountPercent?: number | null;
  notes?: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class SaveCustomer {
  constructor(private readonly customers: CustomerRepository) {}

  async execute(cmd: SaveCustomerCommand): Promise<StoreCustomer> {
    const displayName = cmd.displayName.trim();
    if (!displayName) throw new DomainError("customer.name_required", "Informe o nome do cliente.");
    const email = cmd.email?.trim().toLowerCase() || null;
    if (email && !EMAIL_RE.test(email)) throw new DomainError("customer.invalid_email", "Email inválido.");
    const term = cmd.paymentTermDays ?? null;
    if (term !== null && (!Number.isInteger(term) || term < 0 || term > 365)) {
      throw new DomainError("customer.invalid_term", "Prazo deve ser entre 0 e 365 dias.");
    }
    const discount = cmd.defaultDiscountPercent ?? null;
    if (discount !== null && (!Number.isFinite(discount) || discount < 0 || discount > 100)) {
      throw new DomainError("customer.invalid_discount", "Desconto deve ser entre 0% e 100%.");
    }
    return this.customers.save({
      id: cmd.id,
      storeId: cmd.storeId,
      displayName,
      email,
      phoneE164: normalizePhoneBr(cmd.phone),
      paymentTermDays: term,
      defaultDiscountPercent: discount,
      notes: cmd.notes?.trim() || null,
    });
  }
}
