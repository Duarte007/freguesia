import type { User, UserLocale } from "../../domain/entities/User";
import type { PlatformRole } from "../../domain/value-objects/PlatformRole";

export interface UpsertUserInput {
  authUserId: string;
  name: string;
  email: string | null;
  phoneE164: string | null;
}

export interface CompleteProfileInput {
  name: string;
  phoneE164: string;
  placeholderNames: string[];
  /** The person said they run a store: a customer is promoted, but only on the first completion. */
  storeOwner: boolean;
}

export interface UserRepository {
  findByAuthId(authUserId: string): Promise<User | null>;
  /** Creates or updates name and email from the provider. Never changes the role or the phone (typed in the app). */
  upsertProfile(input: UpsertUserInput): Promise<User>;
  /**
   * Saves the name and phone the user typed in the app, in one transaction. Store accounts linked to
   * the user whose name is one of `placeholderNames` get the real name; a missing phone is filled in.
   * The first completion is remembered for good, so the account type is chosen only once.
   */
  completeProfile(userId: string, input: CompleteProfileInput): Promise<User>;
  markDeleted(authUserId: string): Promise<void>;
  setLocale(userId: string, locale: UserLocale): Promise<void>;
  /** Backend only (service role): changes the platform role. */
  setPlatformRole(userId: string, role: PlatformRole): Promise<void>;
}
