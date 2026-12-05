import { DateTime, parsePlatformRole, parseUserLocale, type UserLocale, type PlatformRole, type UpsertUserInput, type CompleteProfileInput, type User, type UserRepository } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";

interface UserRow {
  id: string;
  clerk_user_id: string;
  name: string;
  email: string | null;
  phone_e164: string | null;
  platform_role: string;
  locale: string | null;
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  authUserId: r.clerk_user_id,
  name: r.name,
  email: r.email,
  phoneE164: r.phone_e164,
  platformRole: parsePlatformRole(r.platform_role),
  locale: parseUserLocale(r.locale),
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
          // no phone: it is typed in the app (/welcome, Account) and the provider must not overwrite it
          deleted_at: null,
        },
        { onConflict: "clerk_user_id" },
      )
      .select("*")
      .single<UserRow>();
    if (error) throw error;
    return toUser(data);
  }

  async completeProfile(userId: string, input: CompleteProfileInput): Promise<User> {
    const { data, error } = await this.db
      .rpc("complete_profile", {
        p_user_id: userId,
        p_name: input.name,
        p_phone: input.phoneE164,
        p_placeholder_names: input.placeholderNames,
        p_store_owner: input.storeOwner,
      })
      .single<UserRow>();
    if (error) throw error;
    return toUser(data);
  }

  async setLocale(userId: string, locale: UserLocale): Promise<void> {
    const { error } = await this.db.from("users").update({ locale }).eq("id", userId);
    if (error) throw error;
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
