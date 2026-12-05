import type { AdminOverview, AdminRepository, AdminUserRow, AuditAction, AuditEntry, PlatformRole, StoreStatus } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./errors";

interface UserRow {
  id: string;
  name: string;
  email: string | null;
  platform_role: PlatformRole;
  created_at: string;
  stores_count: number;
}

const toUser = (r: UserRow): AdminUserRow => ({
  id: r.id,
  name: r.name,
  email: r.email,
  platformRole: r.platform_role,
  createdAt: r.created_at,
  storesCount: r.stores_count,
});

interface AuditRow {
  id: string;
  action: AuditAction;
  target_type: "user" | "store";
  target_id: string;
  details: AuditEntry["details"] | null;
  created_at: string;
  actor: { name: string } | null;
}

/** Admin console over security definer RPCs (each checks super admin and writes the audit log). */
export class SupabaseAdminRepository implements AdminRepository {
  constructor(private readonly db: SupabaseClient) {}

  async overview(): Promise<AdminOverview> {
    const v = check(await this.db.rpc("admin_overview")) as Record<string, number>;
    const n = (k: string) => Number(v[k] ?? 0);
    return {
      users: n("users"),
      storeOwners: n("store_owners"),
      newUsers30d: n("new_users_30d"),
      storesActive: n("stores_active"),
      storesSuspended: n("stores_suspended"),
      sales30d: n("sales_30d"),
      sales30dCents: n("sales_30d_cents"),
      appOrders30d: n("app_orders_30d"),
      openInvoicesCents: n("open_invoices_cents"),
    };
  }

  async searchUsers(query: string | null, limit: number): Promise<AdminUserRow[]> {
    const rows = check(await this.db.rpc("admin_search_users", { p_query: query, p_limit: limit })) as UserRow[];
    return rows.map(toUser);
  }

  async findUser(userId: string): Promise<(AdminUserRow & { authUserId: string }) | null> {
    const row = check(
      await this.db.from("users").select("id, name, email, platform_role, created_at, clerk_user_id").eq("id", userId).is("deleted_at", null).maybeSingle(),
    ) as (Omit<UserRow, "stores_count"> & { clerk_user_id: string }) | null;
    if (!row) return null;
    const stores = await this.db.from("stores").select("id", { count: "exact", head: true }).eq("owner_user_id", userId).is("deleted_at", null);
    check(stores);
    return { ...toUser({ ...row, stores_count: stores.count ?? 0 }), authUserId: row.clerk_user_id };
  }

  async storesOwnedBy(userId: string): Promise<{ id: string; name: string; status: StoreStatus }[]> {
    return check(
      await this.db.from("stores").select("id, name, status").eq("owner_user_id", userId).is("deleted_at", null).order("created_at"),
    ) as { id: string; name: string; status: StoreStatus }[];
  }

  async setUserRole(userId: string, role: PlatformRole, reason: string | null): Promise<void> {
    check(await this.db.rpc("admin_set_user_role", { p_user_id: userId, p_role: role, p_reason: reason }));
  }

  async setStoreStatus(storeId: string, status: StoreStatus, reason: string | null): Promise<void> {
    check(await this.db.rpc("admin_set_store_status", { p_store_id: storeId, p_status: status, p_reason: reason }));
  }

  async logImpersonation(userId: string): Promise<void> {
    check(await this.db.rpc("admin_log_impersonation", { p_user_id: userId }));
  }

  async auditLog(filter: { targetId?: string; limit: number }): Promise<AuditEntry[]> {
    let q = this.db
      .from("admin_audit_log")
      .select("id, action, target_type, target_id, details, created_at, actor:users!admin_audit_log_actor_user_id_fkey(name)")
      .order("created_at", { ascending: false })
      .limit(filter.limit);
    if (filter.targetId) q = q.eq("target_id", filter.targetId);
    const rows = check(await q) as unknown as AuditRow[];
    // target names: one query per kind
    const ids = (t: "user" | "store") => [...new Set(rows.filter((r) => r.target_type === t).map((r) => r.target_id))];
    const [users, stores] = await Promise.all([
      ids("user").length ? this.db.from("users").select("id, name").in("id", ids("user")).is("deleted_at", null) : Promise.resolve({ data: [], error: null }),
      ids("store").length ? this.db.from("stores").select("id, name").in("id", ids("store")).is("deleted_at", null) : Promise.resolve({ data: [], error: null }),
    ]);
    const names = new Map<string, string>();
    for (const r of [...(check(users) ?? []), ...(check(stores) ?? [])] as { id: string; name: string }[]) names.set(r.id, r.name);
    return rows.map((r) => ({
      id: r.id,
      action: r.action,
      actorName: r.actor?.name ?? "—",
      targetType: r.target_type,
      targetId: r.target_id,
      targetName: names.get(r.target_id) ?? null,
      details: r.details ?? {},
      createdAt: r.created_at,
    }));
  }
}
