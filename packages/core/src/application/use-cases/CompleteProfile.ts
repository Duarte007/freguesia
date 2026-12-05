import { isProfileComplete, placeholderNames, type User } from "../../domain/entities/User";
import { normalizePhoneBr } from "../../domain/value-objects/Phone";
import { DomainError } from "../../shared/result";
import type { AuthDirectory } from "../ports/AuthDirectory";
import type { UserRepository } from "../ports/UserRepository";

/** Splits "Maria da Silva" into first name "Maria" and last name "da Silva". */
export function splitName(full: string): { firstName: string; lastName: string } {
  const [firstName = "", ...rest] = full.trim().split(/\s+/);
  return { firstName, lastName: rest.join(" ") };
}

/** What the person said they are on their first visit: a buyer, or someone who runs a store. */
export type AccountType = "customer" | "store_owner";

/**
 * Name and phone, asked at sign-up and on the first visit of anyone who still lacks them
 * (a Google or Apple account brings a name but no phone). The name goes to the auth provider too,
 * because the app re-reads it from there on every request.
 *
 * On that first visit the person also picks the account type. Choosing "store owner" promotes a
 * customer once, only while the profile is still incomplete: after that, only a super admin changes roles.
 */
export class CompleteProfile {
  constructor(
    private readonly users: UserRepository,
    private readonly directory: AuthDirectory,
  ) {}

  async execute(user: User, input: { name: string; phone: string; accountType?: AccountType }): Promise<User> {
    const name = input.name.trim().replace(/\s+/g, " ");
    if (name.length < 2) throw new DomainError("profile.name_required", "Informe seu nome.");
    if (name.length > 80) throw new DomainError("profile.name_too_long", "Nome muito longo: use até 80 letras.");
    const phoneE164 = normalizePhoneBr(input.phone);
    if (!phoneE164) throw new DomainError("profile.phone_required", "Informe seu telefone com DDD.");
    const firstVisit = !isProfileComplete(user);
    let saved = await this.users.completeProfile(user.id, { name, phoneE164, placeholderNames: placeholderNames(user.email) });
    if (firstVisit && input.accountType === "store_owner" && user.platformRole === "customer") {
      await this.users.setPlatformRole(user.id, "store_owner");
      await this.directory.setPlatformRole(user.authUserId, "store_owner");
      saved = { ...saved, platformRole: "store_owner" };
    }
    // after the database: if this fails the user sees an error and saves again (the step is idempotent)
    const { firstName, lastName } = splitName(name);
    await this.directory.setName(user.authUserId, firstName, lastName);
    return saved;
  }
}
