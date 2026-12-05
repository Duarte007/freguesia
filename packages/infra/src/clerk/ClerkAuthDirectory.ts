import { createClerkClient, type ClerkClient } from "@clerk/backend";
import type { AuthDirectory, PlatformRole } from "@freguesia/core";

/** Mirrors the platform role into Clerk publicMetadata (read by the session token). */
export class ClerkAuthDirectory implements AuthDirectory {
  private readonly clerk: ClerkClient;

  constructor(secretKey: string) {
    this.clerk = createClerkClient({ secretKey });
  }

  async setPlatformRole(authUserId: string, role: PlatformRole): Promise<void> {
    await this.clerk.users.updateUserMetadata(authUserId, { publicMetadata: { platformRole: role } });
  }

  async createImpersonationTicket(authUserId: string, actorAuthUserId: string): Promise<string> {
    const token = await this.clerk.actorTokens.create({
      userId: authUserId,
      actor: { sub: actorAuthUserId },
      expiresInSeconds: 120, // the link is used right away
      sessionMaxDurationInSeconds: 30 * 60,
    });
    if (!token.token) throw new Error("Clerk did not return an impersonation ticket");
    return token.token;
  }
}
