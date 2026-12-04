import { createClerkClient, type ClerkClient } from "@clerk/backend";
import type { AuthDirectory, PlatformRole } from "@freguesia/core";

/** Espelha a role global no publicMetadata do Clerk (lido pelo token de sessão). */
export class ClerkAuthDirectory implements AuthDirectory {
  private readonly clerk: ClerkClient;

  constructor(secretKey: string) {
    this.clerk = createClerkClient({ secretKey });
  }

  async setPlatformRole(authUserId: string, role: PlatformRole): Promise<void> {
    await this.clerk.users.updateUserMetadata(authUserId, { publicMetadata: { platformRole: role } });
  }
}
