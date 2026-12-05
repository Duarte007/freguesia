"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { toActionError, type ActionState } from "@/lib/action-result";
import { OWNER_INTENT_COOKIE } from "@/lib/owner-intent";
import { safeNext } from "@/lib/safe-next";
import { assertNotImpersonating } from "@/server/auth";
import { appContext, useCases } from "@/server/container";

const schema = z.object({
  name: z.string().max(200),
  phone: z.string().max(40),
  accountType: z.enum(["customer", "store_owner"]).optional(),
});

/**
 * Saves name and phone. `next` set: the first-visit step, which then goes on to that page.
 * Uses appContext (not requireArea) because requireArea itself sends incomplete profiles here.
 */
export async function saveProfileAction(next: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  const t = await getTranslations("actions");
  let becameOwner = false;
  try {
    const ctx = await appContext();
    if (!ctx) return { error: t("signInAgain") };
    assertNotImpersonating(ctx);
    const parsed = schema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: t("invalidData") };
    const saved = await useCases.completeProfile().execute(ctx.user, parsed.data);
    becameOwner = saved.platformRole === "store_owner" && ctx.user.platformRole === "customer";
  } catch (e) {
    return toActionError(e);
  }
  // the welcome step is done: the sign-up's store preselection is no longer needed
  if (next !== null) (await cookies()).delete(OWNER_INTENT_COOKIE);
  revalidatePath("/", "layout");
  // a new store account with nowhere specific to go starts by creating the store
  if (next !== null) redirect(becameOwner && safeNext(next) === "/" ? "/onboarding" : safeNext(next));
  return { ok: true, message: t("profileSaved") };
}
