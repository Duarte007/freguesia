"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { actionMessage, toActionError, type ActionState } from "@/lib/action-result";
import { assertNotImpersonating, requireArea } from "@/server/auth";

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);

export async function acceptInviteAction(token: string): Promise<ActionState> {
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    const parsed = tokenSchema.safeParse(token);
    if (!parsed.success) return { error: await actionMessage("invalidInvite") };
    await ctx.customers.acceptInvite(parsed.data);
  } catch (e) {
    return toActionError(e);
  }
  redirect("/c");
}
