import type { StoreStatus } from "../../domain/entities/Store";
import type { PlatformRole } from "../../domain/value-objects/PlatformRole";

export interface AdminOverview {
  users: number;
  storeOwners: number;
  newUsers30d: number;
  storesActive: number;
  storesSuspended: number;
  sales30d: number;
  sales30dCents: number;
  appOrders30d: number;
  openInvoicesCents: number;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string | null;
  platformRole: PlatformRole;
  createdAt: string;
  storesCount: number;
}

export type AuditAction = "user.role_changed" | "store.suspended" | "store.reactivated" | "impersonation.started";

export interface AuditEntry {
  id: string;
  action: AuditAction;
  actorName: string;
  targetType: "user" | "store";
  targetId: string;
  targetName: string | null;
  details: { from?: string; to?: string; reason?: string | null };
  createdAt: string;
}

/** Super admin console. Every write is checked and logged by the database. */
export interface AdminRepository {
  overview(): Promise<AdminOverview>;
  searchUsers(query: string | null, limit: number): Promise<AdminUserRow[]>;
  findUser(userId: string): Promise<(AdminUserRow & { authUserId: string }) | null>;
  storesOwnedBy(userId: string): Promise<{ id: string; name: string; status: StoreStatus }[]>;
  setUserRole(userId: string, role: PlatformRole, reason: string | null): Promise<void>;
  setStoreStatus(storeId: string, status: StoreStatus, reason: string | null): Promise<void>;
  logImpersonation(userId: string): Promise<void>;
  auditLog(filter: { targetId?: string; limit: number }): Promise<AuditEntry[]>;
}
