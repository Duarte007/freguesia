"use server";
import { PLATFORM_ROLES } from "@freguesia/core";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionMessage, toActionError, type ActionState } from "@/lib/action-result";
import { assertNotImpersonating, requireArea } from "@/server/auth";
import { useCases } from "@/server/container";

const uuid = z.string().uuid();
const reason = z.string().max(500).optional().transform((v) => v?.trim() || null);

export async function changeRoleAction(userId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const ctx = await requireArea("admin");
    assertNotImpersonating(ctx);
    const input = z.object({ role: z.enum(PLATFORM_ROLES), reason }).parse({ role: form.get("role"), reason: form.get("reason") ?? undefined });
    await useCases.changeUserRole(ctx).execute(uuid.parse(userId), input.role, input.reason);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/admin/users/${userId}`);
  return { ok: true, message: await actionMessage("roleUpdated") };
}

export async function setStoreStatusAction(storeId: string, _: ActionState, form: FormData): Promise<ActionState> {
  let status: "active" | "suspended";
  try {
    const ctx = await requireArea("admin");
    assertNotImpersonating(ctx);
    const input = z.object({ status: z.enum(["active", "suspended"]), reason }).parse({ status: form.get("status"), reason: form.get("reason") ?? undefined });
    status = input.status;
    await useCases.setStoreStatus(ctx).execute(uuid.parse(storeId), input.status, input.reason);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/admin/stores/${storeId}`);
  revalidatePath("/admin/stores");
  return { ok: true, message: await actionMessage(status === "suspended" ? "storeSuspended" : "storeReactivated") };
}

/**
 * Logs the impersonation and returns where to sign in with Clerk's one-time actor ticket. The client
 * signs the admin out first (one session per browser), then the ticket opens a session as the user.
 */
export async function impersonateAction(userId: string): Promise<{ error?: string; ok?: boolean; signInUrl?: string } | undefined> {
  try {
    const ctx = await requireArea("admin");
    assertNotImpersonating(ctx);
    const { userId: adminAuthId } = await auth();
    if (!adminAuthId) throw new Error("not signed in");
    const ticket = await useCases.startImpersonation(ctx).execute(adminAuthId, uuid.parse(userId));
    return { ok: true, signInUrl: `/sign-in?__clerk_ticket=${encodeURIComponent(ticket)}` };
  } catch (e) {
    return toActionError(e);
  }
}
