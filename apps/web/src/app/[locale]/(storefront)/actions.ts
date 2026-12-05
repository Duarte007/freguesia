"use server";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { toActionError, type ActionState } from "@/lib/action-result";
import { assertNotImpersonating, requireArea } from "@/server/auth";
import { storefront, useCases } from "@/server/container";
import { processOutboxAfterResponse } from "@/server/outbox";

const id = z.string().uuid();
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export async function toggleFavoriteAction(storeId: string, storeSlug: string, favorite: boolean): Promise<ActionState> {
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    await (await storefront()).setFavorite(ctx.user.id, id.parse(storeId), favorite);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/stores/${slug.parse(storeSlug)}`);
  revalidatePath("/explore");
  return { ok: true };
}

const orderSchema = z.object({
  items: z.array(z.object({ variantId: z.string().uuid(), quantity: z.number().int().min(0).max(99) })).max(50),
  requestedFor: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  notes: z.string().max(500).nullable(),
});
export type OrderPayload = z.input<typeof orderSchema>;

/** Returns the new order id; the client clears its cart and goes to "Pedidos". */
export async function placeOrderAction(storeId: string, payload: OrderPayload): Promise<{ error?: string; ok?: boolean; orderId?: string }> {
  let orderId: string;
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    const parsed = orderSchema.safeParse(payload);
    if (!parsed.success) return { error: (await getTranslations("actions"))("checkOrderItems") };
    orderId = await useCases.placeOrder(ctx).execute({ storeId: id.parse(storeId), ...parsed.data });
    processOutboxAfterResponse();
  } catch (e) {
    return (await toActionError(e)) ?? {};
  }
  revalidatePath("/c/orders");
  return { ok: true, orderId };
}
