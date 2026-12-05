"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { closeInvoiceAction } from "../../invoices/actions";
import { DateInput } from "@/components/ui/date-input";
import { NoPixWarning } from "@/components/store/no-pix-warning";

export function CloseInvoice({
  storeId,
  customerId,
  months,
  defaultMonth,
  termDays,
  pixReady,
}: {
  storeId: string;
  customerId: string;
  months: { value: string; label: string }[];
  defaultMonth: string;
  termDays: number;
  pixReady: boolean;
}) {
  const { state, action, onSubmit, pending } = useFormAction(closeInvoiceAction.bind(null, storeId));
  const t = useTranslations("invoices");
  const [kind, setKind] = useState("none");
  return (
    <details className="rounded-2xl border border-border px-4 py-3">
      <summary className="cursor-pointer font-medium">{t("closeForCustomer")}</summary>
      <form action={action} onSubmit={onSubmit} className="mt-3 grid gap-3">
        <input type="hidden" name="storeCustomerId" value={customerId} />
        <Field label={t("salesUntil")} hint={t("salesUntilHint")}>
          <Select name="month" defaultValue={defaultMonth}>
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("adjustment")}>
            <Select name="adjustmentKind" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="none">{t("adjNone")}</option>
              <option value="discount">{t("adjDiscount")}</option>
              <option value="surcharge">{t("adjSurcharge")}</option>
            </Select>
          </Field>
          <Field label={t("amount")}>
            <Input name="adjustment" inputMode="decimal" disabled={kind === "none"} placeholder="0,00" />
          </Field>
        </div>
        {kind !== "none" ? (
          <Field label={t("adjReason")}>
            <Input name="adjustmentReason" required maxLength={120} placeholder={t("adjReasonPlaceholder")} />
          </Field>
        ) : null}
        <Field label={t("dueDate")} hint={t("dueDateHint", { days: termDays })}>
          <DateInput name="dueDate" />
        </Field>
        {pixReady ? null : <NoPixWarning storeId={storeId} />}
        <SubmitButton pending={pending} pendingText={t("issuing")}>
          {t("issue")}
        </SubmitButton>
        <FormMessage state={state} />
      </form>
    </details>
  );
}
