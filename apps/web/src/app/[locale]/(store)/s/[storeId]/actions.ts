"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { actionMessage, localized, toActionError, type ActionState, validationError } from "@/lib/action-result";
import { validateProductImage } from "@freguesia/core";
import { parseMoneyInput } from "@/lib/format";
import { fileFromForm } from "@/lib/form-file";
import { requireStoreForWrite } from "@/server/auth";
import { useCases } from "@/server/container";

const id = z.string().uuid();

const storeCtx = (storeId: string) => requireStoreForWrite(id.parse(storeId));

const optText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

/** Optional numeric text field ("" -> null). Accepts a comma as decimal separator; rejects garbage. */
const optNumber = (message: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v, c) => {
      if (!v) return null;
      const n = Number(v.replace(",", "."));
      if (!Number.isFinite(n)) {
        c.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return n;
    });

// ---------- menu ----------
const variantSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  name: z.string().trim().max(40),
  price: z.string().trim().min(1, "Informe o preço de cada variação."),
  isActive: z.boolean(),
  isDefault: z.boolean(),
});
const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Informe o nome do produto.").max(80),
  description: optText(300),
  categoryId: z.string().uuid().nullable(),
  newCategory: optText(40),
  isActive: z.boolean(),
  variants: z.array(variantSchema).min(1, "Cadastre ao menos um tamanho/preço."),
});
export type ProductPayload = z.input<typeof productSchema>;

/**
 * Saves the product, then its photo. `photo` carries either an "image" file (already shrunk in the
 * browser) or "removeImage", or nothing to keep the current photo. The photo is checked before the
 * product is saved; if only the upload fails, the product stays saved and its page says so.
 */
export async function saveProductAction(storeId: string, payload: ProductPayload, photo?: FormData): Promise<ActionState> {
  let target = `/s/${storeId}/menu`;
  try {
    const { ctx } = await storeCtx(storeId);
    const parsed = productSchema.safeParse(payload);
    if (!parsed.success) return validationError(parsed.error);
    const p = parsed.data;
    const image = photo ? await fileFromForm(photo, "image") : null;
    if (image) validateProductImage(image);
    const saved = await useCases.saveProduct(ctx).execute({
      id: p.id,
      storeId,
      categoryId: p.newCategory ? null : p.categoryId,
      newCategory: p.newCategory,
      name: p.name,
      description: p.description,
      isActive: p.isActive,
      variants: p.variants.map((v) => ({
        id: v.id,
        name: v.name,
        priceCents: parseMoneyInput(v.price) ?? 0,
        isActive: v.isActive,
        isDefault: v.isDefault,
      })),
    });
    try {
      if (image) await useCases.manageProductImage(ctx).set(storeId, saved.id, image);
      else if (photo?.get("removeImage") === "1") await useCases.manageProductImage(ctx).remove(storeId, saved.id);
    } catch (e) {
      console.error("product photo failed", e);
      target = `/s/${storeId}/menu/${saved.id}?photo=failed`;
    }
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}/menu`);
  redirect(target);
}

export async function toggleProductAction(storeId: string, productId: string, active: boolean): Promise<ActionState> {
  try {
    const { ctx } = await storeCtx(storeId);
    await useCases.manageCatalog(ctx).setActive(id.parse(productId), z.boolean().parse(active));
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}/menu`);
}

export async function deleteProductAction(storeId: string, productId: string): Promise<ActionState> {
  try {
    const { ctx } = await storeCtx(storeId);
    const pid = id.parse(productId);
    // a removed product is no longer shown anywhere: take its public photo down too (best effort)
    await useCases
      .manageProductImage(ctx)
      .remove(storeId, pid)
      .catch((e) => console.error("product photo cleanup failed", e));
    await useCases.manageCatalog(ctx).remove(pid);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}/menu`);
  redirect(`/s/${storeId}/menu`);
}

// ---------- customers ----------
const customerSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  displayName: z.string().trim().min(1, "Informe o nome do cliente.").max(80),
  phone: optText(30),
  email: optText(120),
  paymentTermDays: optNumber("Prazo deve ser um número de dias."),
  defaultDiscountPercent: optNumber("Desconto deve ser um número, por exemplo 10."),
  notes: optText(300),
  next: z.string().optional(),
});

export async function saveCustomerAction(storeId: string, _: ActionState, form: FormData): Promise<ActionState> {
  let target: string;
  try {
    const { ctx } = await storeCtx(storeId);
    const parsed = customerSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return validationError(parsed.error);
    const { next, ...data } = parsed.data;
    const c = await useCases.saveCustomer(ctx).execute({ ...data, storeId, phone: data.phone });
    target = next === "sell" ? `/s/${storeId}/sell?customer=${c.id}` : `/s/${storeId}/customers/${c.id}`;
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}/customers`);
  redirect(target);
}

export async function deleteCustomerAction(storeId: string, customerId: string): Promise<void> {
  const { ctx } = await storeCtx(storeId);
  await useCases.manageCustomers(ctx).remove(id.parse(customerId));
  revalidatePath(`/s/${storeId}/customers`);
  redirect(`/s/${storeId}/customers`);
}

// ---------- sales ----------
const saleSchema = z.object({
  storeCustomerId: z.string().uuid("Escolha o cliente."),
  items: z.array(z.object({ variantId: z.string().uuid(), quantity: z.number().int().positive() })).min(1, "Adicione ao menos um item."),
  discountMode: z.enum(["none", "amount", "percent"]),
  discountValue: z.string().trim().optional(),
  discountReason: optText(120),
  deliveryFee: z.string().trim().optional(),
  orderedAt: z.string().optional(),
  notes: optText(300),
});
export type SalePayload = z.input<typeof saleSchema>;

export type SaleResult = NonNullable<ActionState> & { orderId?: string };

export async function registerSaleAction(storeId: string, payload: SalePayload): Promise<SaleResult> {
  try {
    const { ctx } = await storeCtx(storeId);
    const parsed = saleSchema.safeParse(payload);
    if (!parsed.success) return (await validationError(parsed.error)) ?? {};
    const s = parsed.data;
    const discountCents = s.discountMode === "amount" ? parseMoneyInput(s.discountValue) : null;
    const discountPercent =
      s.discountMode === "percent" && s.discountValue ? Number(s.discountValue.replace(",", ".")) : null;
    if (discountPercent !== null && !Number.isFinite(discountPercent)) return { error: await localized("Desconto inválido.") };
    const orderId = await useCases.registerSale(ctx).execute({
      storeId,
      storeCustomerId: s.storeCustomerId,
      items: s.items,
      discountCents,
      discountPercent,
      discountReason: s.discountReason,
      // an empty field means "no fee" (what the screen shows), not "store default"
      deliveryFeeCents: parseMoneyInput(s.deliveryFee) ?? 0,
      orderedAt: s.orderedAt || null,
      notes: s.notes,
    });
    revalidatePath(`/s/${storeId}`, "layout");
    return { ok: true, orderId, message: await actionMessage("saleRegistered") };
  } catch (e) {
    return (await toActionError(e)) ?? {};
  }
}

export async function cancelOrderAction(storeId: string, orderId: string): Promise<void> {
  const { ctx } = await storeCtx(storeId);
  await useCases.cancelSale(ctx).execute(id.parse(orderId));
  revalidatePath(`/s/${storeId}`, "layout");
}

// ---------- store settings ----------
const storeSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da loja.").max(80),
  description: optText(300),
  phone: optText(30),
  city: optText(80),
  neighborhood: optText(80),
  visibility: z.enum(["public", "customers_only"]),
  pixKeyType: z
    .enum(["", "cpf", "cnpj", "email", "phone", "random"])
    .transform((v) => (v === "" ? null : v)),
  pixKey: optText(120),
  pixReceiverName: optText(25),
  pixReceiverCity: optText(15),
  defaultPaymentTermDays: z.coerce.number().int().min(0, "Prazo entre 0 e 365 dias.").max(365, "Prazo entre 0 e 365 dias."),
  defaultDeliveryFee: z.string().trim().optional(),
  autoConfirmReceipts: z.literal("on").optional(),
  sendPaymentReminders: z.literal("on").optional(),
  autoCloseMonth: z.literal("on").optional(),
  acceptsCustomerOrders: z.literal("on").optional(),
  brandColor: z
    .string()
    .regex(/^(#[0-9a-fA-F]{6})?$/, "Cor inválida.")
    .optional()
    .transform((v) => v || null),
  opensAt: z.string().regex(/^(\d{2}:\d{2})?$/, "Horário inválido.").optional(),
  closesAt: z.string().regex(/^(\d{2}:\d{2})?$/, "Horário inválido.").optional(),
});

export async function updateStoreAction(storeId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const { ctx } = await storeCtx(storeId);
    const parsed = storeSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return validationError(parsed.error);
    const { defaultDeliveryFee, autoConfirmReceipts, sendPaymentReminders, autoCloseMonth, acceptsCustomerOrders, opensAt, closesAt, ...d } =
      parsed.data;
    // multi-value fields (checkbox groups)
    const cuisineTags = form.getAll("cuisineTags").map(String).slice(0, 10);
    const days = form.getAll("openDays").map(Number);
    if (days.length > 0 && (!opensAt || !closesAt || opensAt === closesAt)) {
      return { error: await localized("Informe o horário de abrir e de fechar (diferentes).") };
    }
    await useCases.updateStoreSettings(ctx).execute(storeId, {
      ...d,
      cuisineTags,
      openingHours: days.length > 0 ? { days, open: opensAt!, close: closesAt! } : null,
      acceptsCustomerOrders: acceptsCustomerOrders === "on",
      defaultDeliveryFeeCents: parseMoneyInput(defaultDeliveryFee) ?? 0,
      autoConfirmReceipts: autoConfirmReceipts === "on",
      sendPaymentReminders: sendPaymentReminders === "on",
      autoCloseMonth: autoCloseMonth === "on",
    });
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}`, "layout");
  return { ok: true, message: await actionMessage("storeUpdated") };
}
