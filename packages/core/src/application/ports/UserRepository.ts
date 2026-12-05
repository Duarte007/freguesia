import type { User } from "../../domain/entities/User";
import type { PlatformRole } from "../../domain/value-objects/PlatformRole";

export interface UpsertUserInput {
  authUserId: string;
  name: string;
  email: string | null;
  phoneE164: string | null;
}

export interface UserRepository {
  findByAuthId(authUserId: string): Promise<User | null>;
  /** Creates or updates profile data. Never changes the role; a null phone keeps the stored one. */
  upsertProfile(input: UpsertUserInput): Promise<User>;
  /**
   * Saves the name and phone the user typed in the app. Store accounts linked to the user that still
   * carry the email-based placeholder name get the real name, and a missing phone is filled in.
   */
  completeProfile(userId: string, input: { name: string; phoneE164: string; previousName: string }): Promise<User>;
  markDeleted(authUserId: string): Promise<void>;
  /** Backend only (service role): changes the platform role. */
  setPlatformRole(userId: string, role: PlatformRole): Promise<void>;
}
