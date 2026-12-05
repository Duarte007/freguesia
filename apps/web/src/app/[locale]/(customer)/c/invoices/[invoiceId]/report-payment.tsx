"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { reportPaymentAction } from "./actions";
import { FileInput } from "@/components/ui/file-input";
import { DateInput } from "@/components/ui/date-input";

export function ReportPayment({ invoiceId, balance, today }: { invoiceId: string; balance: string; today: string }) {
  const t = useTranslations("invoice");
  const { state, action, onSubmit, pending } = useFormAction(reportPaymentAction.bind(null, invoiceId), { flash: true });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <Card className="grid gap-3">
      <div>
        <h2 className="font-semibold">{t("reportTitle")}</h2>
        <p className="text-sm text-muted">{t("reportHint")}</p>
      </div>
      <form ref={ref} action={action} onSubmit={onSubmit} className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("amountPaid")}>
            <Input name="amount" inputMode="decimal" defaultValue={balance} required />
          </Field>
          <Field label={t("paymentDate")}>
            <DateInput name="paidOn" defaultValue={today} max={today} required />
          </Field>
        </div>
        <Field label={t("receipt")} hint={t("receiptHint")}>
          <FileInput name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf" required />
        </Field>
        <SubmitButton pending={pending} pendingText={t("sending")}>
          {t("sendReceipt")}
        </SubmitButton>
        <FormMessage state={state} />
      </form>
    </Card>
  );
}

export function CopyPix({ code }: { code: string }) {
  const t = useTranslations("invoice");
  return (
    <Button
      type="button"
      onClick={async (e) => {
        const btn = e.currentTarget;
        await navigator.clipboard.writeText(code);
        btn.textContent = t("pixCopied");
        setTimeout(() => (btn.textContent = t("copyPix")), 2000);
      }}
    >
      {t("copyPix")}
    </Button>
  );
}
