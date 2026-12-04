import type { User } from "../../domain/entities/User";

export interface UpsertUserInput {
  authUserId: string;
  name: string;
  email: string | null;
  phoneE164: string | null;
}

export interface UserRepository {
  findByAuthId(authUserId: string): Promise<User | null>;
  /** Cria ou atualiza dados de perfil. Nunca altera a role. */
  upsertProfile(input: UpsertUserInput): Promise<User>;
  markDeleted(authUserId: string): Promise<void>;
}
