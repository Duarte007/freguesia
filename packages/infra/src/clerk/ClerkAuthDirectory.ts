import { createClerkClient, type ClerkClient } from "@clerk/backend";
import { DomainError, type AuthDirectory, type PlatformRole } from "@freguesia/core";

/** Mirrors the platform role into Clerk publicMetadata (read by the session token). */
export class ClerkAuthDirectory implements AuthDirectory {
  private readonly clerk: ClerkClient;

  constructor(secretKey: string) {
    this.clerk = createClerkClient({ secretKey });
  }

  async setPlatformRole(authUserId: string, role: PlatformRole): Promise<void> {
    await this.clerk.users.updateUserMetadata(authUserId, { publicMetadata: { platformRole: role } });
  }

  async setName(authUserId: string, firstName: string, lastName: string): Promise<void> {
    await this.clerk.users.updateUser(authUserId, { firstName, lastName });
  }

  async createImpersonationTicket(authUserId: string, actorAuthUserId: string): Promise<string> {
    let token;
    try {
      token = await this.clerk.actorTokens.create({
        userId: authUserId,
        actor: { sub: actorAuthUserId },
        expiresInSeconds: 120, // the ticket is used right away
        sessionMaxDurationInSeconds: 30 * 60,
      });
    } catch (e) {
      console.error("clerk actor token", e);
      throw new DomainError(
        "admin.impersonation_unavailable",
        "O Clerk não liberou o acesso agora. O plano gratuito permite 5 por mês; tente de novo mais tarde.",
      );
    }
    if (!token.token) throw new Error("Clerk did not return an impersonation ticket");
    return token.token;
  }
}
