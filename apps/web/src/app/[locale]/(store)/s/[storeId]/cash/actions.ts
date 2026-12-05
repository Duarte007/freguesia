"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionMessage, toActionError, type ActionState, validationError } from "@/lib/action-result";
import { parseMoneyInput } from "@/lib/format";
import { requireStoreForWrite } from "@/server/auth";
import { useCases } from "@/server/container";

const id = z.string().uuid();

const entrySchema = z.object({
  kind: z.enum(["in", "out"]),
  category: z.enum(["sale", "other_income", "ingredients", "packaging", "gas", "delivery", "other_expense"], {
    message: "Escolha a categoria.",
  }),
  amount: z.string().trim().min(1, "Informe o valor."),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  description: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => v || null),
});

export async function addCashEntryAction(storeId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const { ctx } = await requireStoreForWrite(id.parse(storeId));
    const parsed = entrySchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return validationError(parsed.error);
    const { amount, ...d } = parsed.data;
    await useCases.manageCash(ctx).add({ ...d, storeId, amountCents: parseMoneyInput(amount) ?? 0 });
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}/cash`);
  return { ok: true, message: await actionMessage("entrySaved") };
}

export async function removeCashEntryAction(storeId: string, entryId: string): Promise<ActionState> {
  try {
    const { ctx } = await requireStoreForWrite(id.parse(storeId));
    await useCases.manageCash(ctx).remove(id.parse(entryId));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}/cash`);
  return { ok: true };
}
