import type { NotificationPreferencesRepository, PushSubscriptionInput } from "@freguesia/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { check } from "./errors";

export class SupabaseNotificationPreferences implements NotificationPreferencesRepository {
  constructor(private readonly db: SupabaseClient) {}

  async savePushSubscription(input: PushSubscriptionInput): Promise<void> {
    check(
      await this.db.rpc("save_push_subscription", {
        p_endpoint: input.endpoint,
        p_p256dh: input.p256dh,
        p_auth: input.auth,
        p_user_agent: input.userAgent,
      }),
    );
  }

  async removePushSubscription(endpoint: string): Promise<void> {
    check(await this.db.from("push_subscriptions").delete().eq("endpoint", endpoint));
  }

  async countPushDevices(): Promise<number> {
    const res = await this.db.from("push_subscriptions").select("id", { count: "exact", head: true });
    check(res);
    return res.count ?? 0;
  }

  async emailEnabled(): Promise<boolean> {
    return Boolean(check(await this.db.rpc("my_email_notifications")));
  }

  async setEmailEnabled(enabled: boolean): Promise<void> {
    check(await this.db.rpc("set_my_email_notifications", { p_enabled: enabled }));
  }
}
