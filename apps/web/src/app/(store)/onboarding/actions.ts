"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toActionError, type ActionState } from "@/lib/action-result";
import { assertNotImpersonating, requireArea } from "@/server/auth";
import { useCases } from "@/server/container";

const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome da loja.").max(80),
  slug: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(80).optional(),
  neighborhood: z.string().trim().max(80).optional(),
  visibility: z.enum(["public", "customers_only"]).default("customers_only"),
});

export async function createStoreAction(_: ActionState, form: FormData): Promise<ActionState> {
  let storeId: string;
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    const parsed = schema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };
    const uc = useCases.becomeStoreOwner(ctx);
    await uc.promote(ctx.user);
    const store = await uc.createStore({ ...ctx.user, platformRole: "store_owner" }, parsed.data);
    storeId = store.id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/s/${storeId}`);
}
