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
}
