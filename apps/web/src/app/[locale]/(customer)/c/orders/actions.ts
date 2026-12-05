"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionMessage, toActionError, type ActionState } from "@/lib/action-result";
import { assertNotImpersonating, requireArea } from "@/server/auth";

export async function cancelMyOrderAction(orderId: string): Promise<ActionState> {
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    await ctx.sales.cancelMyOrder(z.string().uuid().parse(orderId));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath("/c/orders");
  return { ok: true, message: await actionMessage("orderCancelled") };
}
