import type { PushMessage, PushSender } from "@freguesia/core";
import { DateTime } from "@freguesia/core/date";
import type { SupabaseClient } from "@supabase/supabase-js";
import { WebPushError, sendNotification } from "web-push";

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  /** "mailto:..." or an https URL the push services can use to reach the sender. */
  subject: string;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Web Push (VAPID) to every device of a user, using the service role to read push_subscriptions.
 * Devices that the push service says are gone (404/410) are deleted.
 */
export class WebPushSender implements PushSender {
  constructor(
    private readonly service: SupabaseClient,
    private readonly vapid: VapidKeys,
  ) {}

  async send(userId: string, message: PushMessage): Promise<void> {
    const { data, error } = await this.service.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
    if (error) {
      console.error("push: could not load subscriptions", error.message);
      return;
    }
    const payload = JSON.stringify(message);
    for (const s of (data ?? []) as SubscriptionRow[]) {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          vapidDetails: this.vapid,
          TTL: 60 * 60 * 24,
          urgency: "normal",
          timeout: 10_000,
        });
        await this.service.from("push_subscriptions").update({ last_used_at: DateTime.now().toISO() }).eq("id", s.id);
      } catch (e) {
        if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) {
          await this.service.from("push_subscriptions").delete().eq("id", s.id);
        } else {
          console.error("push: send failed", e instanceof Error ? e.message : e);
        }
      }
    }
  }
}
