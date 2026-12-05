"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toActionError, type ActionState, validationError } from "@/lib/action-result";
import { assertNotImpersonating, requireArea } from "@/server/auth";
import { useCases } from "@/server/container";

const schema = z.object({
  name: z.string().trim().min(2, "Informe o nome da loja.").max(80),
  slug: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(80).optional(),
  neighborhood: z.string().trim().max(80).optional(),
  visibility: z.enum(["public", "customers_only"]).default("customers_only"),
  intent: z.enum(["create", "skip"]).default("create"),
  pixKeyType: z.enum(["cpf", "cnpj", "email", "phone", "random"]).optional().or(z.literal("").transform(() => undefined)),
  pixKey: z.string().trim().max(120).optional(),
  pixReceiverName: z.string().trim().max(25).optional(),
  pixReceiverCity: z.string().trim().max(15).optional(),
}).refine((d) => d.intent === "skip" || Boolean(d.pixKey), { message: 'Informe a chave Pix ou toque em "Pular por agora".' });

export async function createStoreAction(_: ActionState, form: FormData): Promise<ActionState> {
  let storeId: string;
  try {
    // only store accounts (chosen at sign-up or granted by a super admin); RLS checks it again
    const ctx = await requireArea("store");
    assertNotImpersonating(ctx);
    const parsed = schema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return validationError(parsed.error);
    const { intent, pixKeyType, pixKey, pixReceiverName, pixReceiverCity, ...data } = parsed.data;
    const store = await useCases.createStore(ctx).execute(ctx.user, {
      ...data,
      // "skip" ignores whatever was half-typed in the Pix step: the owner sets it up later in the settings
      pix: intent === "skip" ? null : { pixKeyType: pixKeyType ?? null, pixKey: pixKey ?? null, pixReceiverName: pixReceiverName ?? null, pixReceiverCity: pixReceiverCity ?? null },
    });
    storeId = store.id;
  } catch (e) {
    return toActionError(e);
  }
  redirect(`/s/${storeId}`);
}
