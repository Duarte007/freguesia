import type { PlatformRole } from "../../domain/value-objects/PlatformRole";

/** Identity provider (Clerk). Writes the role to the public profile for the session token. */
export interface AuthDirectory {
  setPlatformRole(authUserId: string, role: PlatformRole): Promise<void>;
  /** Writes the name to the provider profile (the app reads it from there on every request). */
  setName(authUserId: string, firstName: string, lastName: string): Promise<void>;
  /** One-time sign-in ticket that opens the app as `authUserId`, acting as `actorAuthUserId`. */
  createImpersonationTicket(authUserId: string, actorAuthUserId: string): Promise<string>;
}
