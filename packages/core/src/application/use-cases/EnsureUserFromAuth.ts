import type { User } from "../../domain/entities/User";
import type { PlatformRole } from "../../domain/value-objects/PlatformRole";
import type { AuthDirectory } from "../ports/AuthDirectory";
import type { UpsertUserInput, UserRepository } from "../ports/UserRepository";
import { SyncUserFromAuth } from "./SyncUserFromAuth";

/**
 * Garante que o usuário logado existe no banco (sem depender do webhook) e que a role
 * do token (Clerk) espelha a do banco, que é a fonte da verdade.
 */
export class EnsureUserFromAuth {
  private readonly sync: SyncUserFromAuth;

  constructor(
    private readonly users: UserRepository,
    private readonly directory: AuthDirectory,
  ) {
    this.sync = new SyncUserFromAuth(users);
  }

  async execute(profile: UpsertUserInput, tokenRole: PlatformRole | null): Promise<{ user: User; roleChanged: boolean }> {
    const existing = await this.users.findByAuthId(profile.authUserId);
    const user =
      existing && existing.name === profile.name && existing.email === profile.email
        ? existing
        : ((await this.sync.execute({ type: existing ? "user.updated" : "user.created", user: profile })) as User);
    const roleChanged = tokenRole !== user.platformRole;
    if (roleChanged) await this.directory.setPlatformRole(user.authUserId, user.platformRole);
    return { user, roleChanged };
  }
}
