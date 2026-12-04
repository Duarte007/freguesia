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
  /** Creates or updates profile data. Never changes the role. */
  upsertProfile(input: UpsertUserInput): Promise<User>;
  markDeleted(authUserId: string): Promise<void>;
  /** Backend only (service role): changes the platform role. */
  setPlatformRole(userId: string, role: PlatformRole): Promise<void>;
}
