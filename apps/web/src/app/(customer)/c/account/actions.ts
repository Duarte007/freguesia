"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionState } from "@/lib/action-result";
import { assertNotImpersonating, requireArea } from "@/server/auth";

const subscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Saves this device's push subscription for the signed-in user. */
export async function savePushSubscriptionAction(subscription: unknown, userAgent: string | null): Promise<ActionState> {
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    const sub = subscriptionSchema.parse(subscription);
    await ctx.notifications.savePushSubscription({
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      userAgent: userAgent ? userAgent.slice(0, 300) : null,
    });
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/c/account");
  return { ok: true, message: "Avisos ligados neste aparelho." };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionState> {
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    await ctx.notifications.removePushSubscription(z.url().max(1000).parse(endpoint));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/c/account");
  return { ok: true, message: "Avisos desligados neste aparelho." };
}

export async function setEmailNotificationsAction(enabled: boolean): Promise<ActionState> {
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    await ctx.notifications.setEmailEnabled(z.boolean().parse(enabled));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/c/account");
  return { ok: true, message: enabled ? "E-mails das lojas ligados." : "E-mails das lojas desligados." };
}
