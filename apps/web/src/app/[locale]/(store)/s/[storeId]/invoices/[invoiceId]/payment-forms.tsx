"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { cancelInvoiceAction, registerPaymentAction, reviewPaymentAction } from "../actions";
import { FileInput } from "@/components/ui/file-input";
import { DateInput } from "@/components/ui/date-input";

export function ReviewPayment({ storeId, invoiceId, paymentId }: { storeId: string; invoiceId: string; paymentId: string }) {
  const t = useTranslations("invoices");
  const confirm = useFormAction(reviewPaymentAction.bind(null, storeId, invoiceId, paymentId, true), { flash: true });
  const reject = useFormAction(reviewPaymentAction.bind(null, storeId, invoiceId, paymentId, false), { flash: true });
  return (
    <div className="grid gap-2">
      <form action={confirm.action} onSubmit={confirm.onSubmit}>
        <SubmitButton pending={confirm.pending} pendingText={t("confirming")} className="w-full">
          {t("confirmPayment")}
        </SubmitButton>
      </form>
      <details className="group">
        <summary className="cursor-pointer list-none text-center text-sm text-danger">{t("rejectEllipsis")}</summary>
        <form action={reject.action} onSubmit={reject.onSubmit} className="mt-2 grid gap-2">
          <Field label={t("rejectReason")} hint={t("rejectReasonHint")}>
            <Input name="reason" required maxLength={200} placeholder={t("rejectReasonPlaceholder")} />
          </Field>
          <SubmitButton pending={reject.pending} pendingText={t("rejecting")} variant="danger">
            {t("rejectPayment")}
          </SubmitButton>
        </form>
      </details>
      <FormMessage state={confirm.state ?? reject.state} />
    </div>
  );
}

export function RegisterPayment({ storeId, invoiceId, balance, today }: { storeId: string; invoiceId: string; balance: string; today: string }) {
  const t = useTranslations("invoices");
  const { state, action, onSubmit, pending } = useFormAction(registerPaymentAction.bind(null, storeId, invoiceId), { flash: true });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <Card className="grid gap-3">
      <div>
        <h2 className="font-semibold">{t("registerPayment")}</h2>
        <p className="text-sm text-muted">{t("registerPaymentText")}</p>
      </div>
      <form ref={ref} action={action} onSubmit={onSubmit} className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("amount")}>
            <Input name="amount" inputMode="decimal" defaultValue={balance} required />
          </Field>
          <Field label={t("date")}>
            <DateInput name="paidOn" defaultValue={today} max={today} required />
          </Field>
        </div>
        <Field label={t("method")}>
          <Select name="method" defaultValue="pix">
            <option value="pix">Pix</option>
            <option value="cash">{t("cash")}</option>
            <option value="other">{t("other")}</option>
          </Select>
        </Field>
        <Field label={t("note")}>
          <Input name="note" maxLength={200} placeholder={t("optional")} />
        </Field>
        <Field label={t("receipt")} hint={t("receiptHint")}>
          <FileInput name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf" />
        </Field>
        <SubmitButton pending={pending}>{t("registerPayment")}</SubmitButton>
        <FormMessage state={state} />
      </form>
    </Card>
  );
}

export function CancelInvoice({ storeId, invoiceId }: { storeId: string; invoiceId: string }) {
  const t = useTranslations("invoices");
  const { state, action, onSubmit, pending } = useFormAction(cancelInvoiceAction.bind(null, storeId, invoiceId), { flash: true });
  return (
    <details className="rounded-2xl border border-border px-4 py-3">
      <summary className="cursor-pointer text-sm text-danger">{t("cancelInvoice")}</summary>
      <form action={action} onSubmit={onSubmit} className="mt-3 grid gap-3">
        <p className="text-sm text-muted">{t("cancelText")}</p>
        <Field label={t("reason")}>
          <Input name="reason" required maxLength={200} placeholder={t("cancelReasonPlaceholder")} />
        </Field>
        <SubmitButton pending={pending} pendingText={t("canceling")} variant="danger">
          {t("cancelInvoice")}
        </SubmitButton>
        <FormMessage state={state} />
      </form>
    </details>
  );
}
