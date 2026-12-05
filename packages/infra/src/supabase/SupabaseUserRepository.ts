import { DateTime, parsePlatformRole, type PlatformRole, type UpsertUserInput, type User, type UserRepository } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";

interface UserRow {
  id: string;
  clerk_user_id: string;
  name: string;
  email: string | null;
  phone_e164: string | null;
  platform_role: string;
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  authUserId: r.clerk_user_id,
  name: r.name,
  email: r.email,
  phoneE164: r.phone_e164,
  platformRole: parsePlatformRole(r.platform_role),
});

export class SupabaseUserRepository implements UserRepository {
  constructor(private readonly db: SupabaseClient) {}

  async findByAuthId(authUserId: string): Promise<User | null> {
    const { data, error } = await this.db.from("users").select("*").eq("clerk_user_id", authUserId).maybeSingle<UserRow>();
    if (error) throw error;
    return data ? toUser(data) : null;
  }

  async upsertProfile(input: UpsertUserInput): Promise<User> {
    const { data, error } = await this.db
      .from("users")
      .upsert(
        {
          clerk_user_id: input.authUserId,
          name: input.name,
          email: input.email,
          // the phone is typed in the app (Clerk has none): a null from the provider must not erase it
          ...(input.phoneE164 ? { phone_e164: input.phoneE164 } : {}),
          deleted_at: null,
        },
        { onConflict: "clerk_user_id" },
      )
      .select("*")
      .single<UserRow>();
    if (error) throw error;
    return toUser(data);
  }

  async completeProfile(userId: string, input: { name: string; phoneE164: string; previousName: string }): Promise<User> {
    const { data, error } = await this.db
      .from("users")
      .update({ name: input.name, phone_e164: input.phoneE164 })
      .eq("id", userId)
      .select("*")
      .single<UserRow>();
    if (error) throw error;
    // Store accounts created from this user still carry the placeholder name (email prefix):
    // only those get the real name, so a name the store typed itself is kept.
    const renamed = await this.db
      .from("store_customers")
      .update({ display_name: input.name })
      .eq("user_id", userId)
      .eq("display_name", input.previousName);
    if (renamed.error) throw renamed.error;
    const phoned = await this.db
      .from("store_customers")
      .update({ phone_e164: input.phoneE164 })
      .eq("user_id", userId)
      .is("phone_e164", null);
    if (phoned.error) throw phoned.error;
    return toUser(data);
  }

  async markDeleted(authUserId: string): Promise<void> {
    const { error } = await this.db
      .from("users")
      .update({ deleted_at: DateTime.now().toISO() })
      .eq("clerk_user_id", authUserId);
    if (error) throw error;
  }

  async setPlatformRole(userId: string, role: PlatformRole): Promise<void> {
    const { error } = await this.db.from("users").update({ platform_role: role }).eq("id", userId);
    if (error) throw error;
  }
}
