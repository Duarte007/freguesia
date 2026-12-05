"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionMessage, localized, toActionError, type ActionState } from "@/lib/action-result";
import { parseMoneyInput } from "@/lib/format";
import { requireStoreForWrite } from "@/server/auth";
import { useCases } from "@/server/container";
import { processOutboxAfterResponse } from "@/server/outbox";

const schema = z.object({
  decision: z.enum(["accept", "reject"]),
  reason: z.string().trim().max(300).optional(),
  deliveryFee: z.string().trim().max(20).optional(),
  discount: z.string().trim().max(20).optional(),
});

export async function reviewOrderAction(storeId: string, orderId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const { ctx } = await requireStoreForWrite(z.string().uuid().parse(storeId));
    const parsed = schema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: await localized("Dados inválidos.") };
    const d = parsed.data;
    await useCases.reviewOrder(ctx).execute({
      orderId: z.string().uuid().parse(orderId),
      accept: d.decision === "accept",
      reason: d.reason || null,
      // the fields exist only in "Ajustar valores": there, a cleared field means zero
      deliveryFeeCents: d.deliveryFee === undefined ? null : (parseMoneyInput(d.deliveryFee) ?? 0),
      discountCents: d.discount === undefined ? null : (parseMoneyInput(d.discount) ?? 0),
    });
    processOutboxAfterResponse();
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}`, "layout");
  return { ok: true, message: await actionMessage(form.get("decision") === "accept" ? "orderAccepted" : "orderRejected") };
}
