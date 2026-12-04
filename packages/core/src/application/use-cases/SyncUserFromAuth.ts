import type { UpsertUserInput, UserRepository } from "../ports/UserRepository";
import type { User } from "../../domain/entities/User";

export type AuthUserEvent =
  | { type: "user.created" | "user.updated"; user: UpsertUserInput }
  | { type: "user.deleted"; authUserId: string };

/** Mantém a tabela `users` em sincronia com o provedor de autenticação. */
export class SyncUserFromAuth {
  constructor(private readonly users: UserRepository) {}

  async execute(event: AuthUserEvent): Promise<User | null> {
    if (event.type === "user.deleted") {
      await this.users.markDeleted(event.authUserId);
      return null;
    }
    const name = event.user.name.trim() || event.user.email?.split("@")[0] || "Sem nome";
    return this.users.upsertProfile({ ...event.user, name });
  }
}
