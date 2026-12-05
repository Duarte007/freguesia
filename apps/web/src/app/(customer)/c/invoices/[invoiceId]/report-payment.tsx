"use client";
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
  const { state, action, onSubmit, pending } = useFormAction(reportPaymentAction.bind(null, invoiceId), { flash: true });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <Card className="grid gap-3">
      <div>
        <h2 className="font-semibold">Já pagou? Informe aqui</h2>
        <p className="text-sm text-muted">Mande o comprovante. A loja confere e confirma o pagamento.</p>
      </div>
      <form ref={ref} action={action} onSubmit={onSubmit} className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Valor pago (R$)">
            <Input name="amount" inputMode="decimal" defaultValue={balance} required />
          </Field>
          <Field label="Data do pagamento">
            <DateInput name="paidOn" defaultValue={today} max={today} required />
          </Field>
        </div>
        <Field label="Comprovante" hint="Foto ou PDF, até 4 MB.">
          <FileInput name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf" required />
        </Field>
        <SubmitButton pending={pending} pendingText="Enviando…">
          Enviar comprovante
        </SubmitButton>
        <FormMessage state={state} />
      </form>
    </Card>
  );
}

export function CopyPix({ code }: { code: string }) {
  return (
    <Button
      type="button"
      onClick={async (e) => {
        const btn = e.currentTarget;
        await navigator.clipboard.writeText(code);
        btn.textContent = "Código copiado!";
        setTimeout(() => (btn.textContent = "Copiar código Pix"), 2000);
      }}
    >
      Copiar código Pix
    </Button>
  );
}
