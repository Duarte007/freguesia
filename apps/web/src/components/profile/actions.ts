"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { toActionError, type ActionState } from "@/lib/action-result";
import { safeNext } from "@/lib/safe-next";
import { assertNotImpersonating } from "@/server/auth";
import { appContext, useCases } from "@/server/container";

const schema = z.object({
  name: z.string().max(200),
  phone: z.string().max(40),
});

/**
 * Saves name and phone. `next` set: the first-visit step, which then goes on to that page.
 * Uses appContext (not requireArea) because requireArea itself sends incomplete profiles here.
 */
export async function saveProfileAction(next: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  const t = await getTranslations("actions");
  try {
    const ctx = await appContext();
    if (!ctx) return { error: t("signInAgain") };
    assertNotImpersonating(ctx);
    const parsed = schema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: t("invalidData") };
    await useCases.completeProfile().execute(ctx.user, parsed.data);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/", "layout");
  if (next !== null) redirect(safeNext(next));
  return { ok: true, message: t("profileSaved") };
}
