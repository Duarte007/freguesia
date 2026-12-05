import type { StoreStatus } from "../../domain/entities/Store";
import { PLATFORM_ROLES, type PlatformRole } from "../../domain/value-objects/PlatformRole";
import { DomainError } from "../../shared/result";
import type { AdminRepository } from "../ports/AdminRepository";
import type { AuthDirectory } from "../ports/AuthDirectory";

const MAX_REASON = 500;

function cleanReason(reason: string | null | undefined): string | null {
  const r = reason?.trim() ?? "";
  if (r.length > MAX_REASON) throw new DomainError("admin.reason_too_long", "Motivo muito longo (até 500 caracteres).");
  return r || null;
}

/** Changes a user's role in the database (source of truth) and mirrors it to the identity provider. */
export class ChangeUserRole {
  constructor(
    private readonly admin: AdminRepository,
    private readonly directory: AuthDirectory,
  ) {}

  async execute(userId: string, role: PlatformRole, reason?: string | null): Promise<void> {
    if (!PLATFORM_ROLES.includes(role)) throw new DomainError("admin.invalid_role", "Papel inválido.");
    const user = await this.admin.findUser(userId);
    if (!user) throw new DomainError("not_found", "Usuário não encontrado.");
    await this.admin.setUserRole(userId, role, cleanReason(reason));
    // best effort: if this fails, the next request of that user mirrors the role again (EnsureUserFromAuth)
    await this.directory.setPlatformRole(user.authUserId, role).catch(() => {});
  }
}

export class SetStoreStatus {
  constructor(private readonly admin: AdminRepository) {}

  async execute(storeId: string, status: StoreStatus, reason?: string | null): Promise<void> {
    const r = cleanReason(reason);
    if (status === "suspended" && !r) {
      throw new DomainError("admin.reason_required", "Informe o motivo da suspensão. A dona da loja vai ver.");
    }
    await this.admin.setStoreStatus(storeId, status, r);
  }
}

/** Gets the one-time sign-in ticket to view the app as the user, then logs it (only real entries are logged). */
export class StartImpersonation {
  constructor(
    private readonly admin: AdminRepository,
    private readonly directory: AuthDirectory,
  ) {}

  async execute(adminAuthUserId: string, userId: string): Promise<string> {
    const user = await this.admin.findUser(userId);
    if (!user) throw new DomainError("not_found", "Usuário não encontrado.");
    if (user.authUserId === adminAuthUserId) throw new DomainError("admin.self", "Você já está na sua própria conta.");
    if (user.platformRole === "super_admin") {
      throw new DomainError("admin.impersonate_admin", "Não é possível entrar como outro super admin.");
    }
    const ticket = await this.directory.createImpersonationTicket(user.authUserId, adminAuthUserId);
    await this.admin.logImpersonation(userId);
    return ticket;
  }
}
