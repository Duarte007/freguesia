import type { PlatformRole } from "../../domain/value-objects/PlatformRole";

/** Identity provider (Clerk). Writes the role to the public profile for the session token. */
export interface AuthDirectory {
  setPlatformRole(authUserId: string, role: PlatformRole): Promise<void>;
}
