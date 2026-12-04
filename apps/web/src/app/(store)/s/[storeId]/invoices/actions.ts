"use server";
import { DomainError } from "@freguesia/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toActionError, type ActionState } from "@/lib/action-result";
import { receiptFromForm } from "@/lib/form-file";
import { parseMoneyInput } from "@/lib/format";
import { MONTH_RE } from "@/lib/invoice";
import { requireStoreForWrite } from "@/server/auth";
import { useCases } from "@/server/container";
import { processOutboxAfterResponse } from "@/server/outbox";

const id = z.string().uuid();
const storeCtx = (storeId: string) => requireStoreForWrite(id.parse(storeId));
const month = z.string().regex(MONTH_RE, "Escolha o mês.");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data.");
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const firstError = (e: z.ZodError) => ({ error: e.issues[0]?.message ?? "Dados inválidos." });

const closeSchema = z.object({
  storeCustomerId: id,
  month,
  adjustmentKind: z.enum(["none", "discount", "surcharge"]).default("none"),
  adjustment: z.string().trim().optional(),
  adjustmentReason: optText(120),
  dueDate: z
    .string()
    .optional()
    .transform((v) => v || null)
    .pipe(day.nullable()),
});

export async function closeInvoiceAction(storeId: string, _: ActionState, form: FormData): Promise<ActionState> {
  let invoiceId: string;
  try {
    const { ctx } = await storeCtx(storeId);
    const parsed = closeSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return firstError(parsed.error);
    const d = parsed.data;
    const amount = d.adjustmentKind === "none" ? 0 : (parseMoneyInput(d.adjustment) ?? 0);
    if (d.adjustmentKind !== "none" && amount <= 0) return { error: "Informe o valor do desconto ou acréscimo." };
    invoiceId = await useCases.manageInvoices(ctx).close({
      storeId,
      storeCustomerId: d.storeCustomerId,
      month: d.month,
      adjustmentCents: d.adjustmentKind === "discount" ? -amount : amount,
      adjustmentReason: d.adjustmentReason,
      dueDate: d.dueDate,
    });
  } catch (e) {
    return toActionError(e);
  }
  processOutboxAfterResponse();
  revalidatePath(`/s/${storeId}`, "layout");
  redirect(`/s/${storeId}/invoices/${invoiceId}`);
}

export async function closeMonthAction(storeId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const { ctx } = await storeCtx(storeId);
    const parsed = z.object({ month }).safeParse(Object.fromEntries(form));
    if (!parsed.success) return firstError(parsed.error);
    const n = await useCases.manageInvoices(ctx).closeMonth(storeId, parsed.data.month);
    if (n > 0) processOutboxAfterResponse();
    revalidatePath(`/s/${storeId}`, "layout");
    return n === 0
      ? { ok: true, message: "Nenhum cliente com vendas em aberto até esse mês." }
      : { ok: true, message: n === 1 ? "1 fatura emitida." : `${n} faturas emitidas.` };
  } catch (e) {
    return toActionError(e);
  }
}

export async function cancelInvoiceAction(storeId: string, invoiceId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const { ctx } = await storeCtx(storeId);
    const reason = z.string().trim().max(200).parse(form.get("reason") ?? "");
    await useCases.manageInvoices(ctx).cancel(id.parse(invoiceId), reason);
  } catch (e) {
    return toActionError(e);
  }
  revalidatePath(`/s/${storeId}`, "layout");
  return { ok: true, message: "Fatura cancelada. As vendas voltaram para a conta do cliente." };
}

export async function reviewPaymentAction(
  storeId: string,
  invoiceId: string,
  paymentId: string,
  approve: boolean,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const { ctx } = await storeCtx(storeId);
    const reason = approve ? null : z.string().trim().max(200).parse(form.get("reason") ?? "");
    await useCases.manageInvoices(ctx).review(id.parse(paymentId), z.boolean().parse(approve), reason);
  } catch (e) {
    return toActionError(e);
  }
  processOutboxAfterResponse();
  revalidatePath(`/s/${storeId}`, "layout");
  revalidatePath(`/s/${storeId}/invoices/${invoiceId}`);
  return { ok: true, message: approve ? "Pagamento confirmado." : "Pagamento recusado. O cliente vai ser avisado." };
}

const paymentSchema = z.object({
  amount: z.string().trim().min(1, "Informe o valor pago."),
  paidOn: day,
  method: z.enum(["pix", "cash", "other"]),
  note: optText(200),
});

export async function registerPaymentAction(storeId: string, invoiceId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const { ctx } = await storeCtx(storeId);
    const parsed = paymentSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return firstError(parsed.error);
    const p = parsed.data;
    const amountCents = parseMoneyInput(p.amount);
    if (!amountCents) throw new DomainError("payment.invalid_amount", "Informe o valor pago.");
    await useCases.manageInvoices(ctx).registerPayment({
      storeId,
      invoiceId: id.parse(invoiceId),
      amountCents,
      paidOn: p.paidOn,
      method: p.method,
      note: p.note,
      receipt: await receiptFromForm(form),
    });
  } catch (e) {
    return toActionError(e);
  }
  processOutboxAfterResponse();
  revalidatePath(`/s/${storeId}`, "layout");
  return { ok: true, message: "Pagamento registrado." };
}
