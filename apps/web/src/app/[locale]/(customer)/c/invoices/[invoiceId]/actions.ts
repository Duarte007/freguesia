"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionMessage, localized, toActionError, type ActionState, validationError } from "@/lib/action-result";
import { receiptFromForm } from "@/lib/form-file";
import { parseMoneyInput } from "@/lib/format";
import { assertNotImpersonating, requireArea } from "@/server/auth";
import { useCases } from "@/server/container";
import { processOutboxAfterResponse } from "@/server/outbox";

const schema = z.object({
  amount: z.string().trim().min(1, "Informe o valor pago."),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data do pagamento."),
});

export async function reportPaymentAction(invoiceId: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const ctx = await requireArea("customer");
    assertNotImpersonating(ctx);
    const parsed = schema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return validationError(parsed.error);
    const receipt = await receiptFromForm(form);
    if (!receipt) return { error: await localized("Anexe o comprovante (foto ou PDF).") };
    await useCases.reportPayment(ctx).execute({
      invoiceId: z.string().uuid().parse(invoiceId),
      amountCents: parseMoneyInput(parsed.data.amount) ?? 0,
      paidOn: parsed.data.paidOn,
      receipt,
    });
  } catch (e) {
    return toActionError(e);
  }
  processOutboxAfterResponse();
  revalidatePath(`/c/invoices/${invoiceId}`);
  revalidatePath("/c");
  return { ok: true, message: await actionMessage("paymentReported") };
}
