import type { User } from "../../domain/entities/User";
import type { PlatformRole } from "../../domain/value-objects/PlatformRole";
import type { AuthDirectory } from "../ports/AuthDirectory";
import type { UpsertUserInput, UserRepository } from "../ports/UserRepository";
import { SyncUserFromAuth } from "./SyncUserFromAuth";

/**
 * Ensures the signed-in user exists in the database (without relying on the webhook) and that
 * the role stored at the provider (Clerk publicMetadata) mirrors the database role, which is the
 * source of truth. Compare against the stored metadata, not the session token: a token stays stale
 * until it refreshes, which would trigger a provider write on every request.
 */
export class EnsureUserFromAuth {
  private readonly sync: SyncUserFromAuth;

  constructor(
    private readonly users: UserRepository,
    private readonly directory: AuthDirectory,
  ) {
    this.sync = new SyncUserFromAuth(users);
  }

  async execute(profile: UpsertUserInput, providerRole: PlatformRole | null): Promise<{ user: User; roleChanged: boolean }> {
    const existing = await this.users.findByAuthId(profile.authUserId);
    const user =
      existing && existing.name === profile.name && existing.email === profile.email
        ? existing
        : ((await this.sync.execute({ type: existing ? "user.updated" : "user.created", user: profile })) as User);
    const roleChanged = providerRole !== user.platformRole;
    if (roleChanged) await this.directory.setPlatformRole(user.authUserId, user.platformRole);
    return { user, roleChanged };
  }
}
