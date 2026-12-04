import type { PlatformRole } from "../value-objects/PlatformRole";

export interface User {
  id: string;
  authUserId: string;
  name: string;
  email: string | null;
  phoneE164: string | null;
  platformRole: PlatformRole;
}
