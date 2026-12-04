import type { PlatformRole } from "../../domain/value-objects/PlatformRole";

/** Provedor de identidade (Clerk). Escreve a role no perfil público para o token de sessão. */
export interface AuthDirectory {
  setPlatformRole(authUserId: string, role: PlatformRole): Promise<void>;
}
