"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { cancelInvoiceAction, registerPaymentAction, reviewPaymentAction } from "../actions";
import { FileInput } from "@/components/ui/file-input";
import { DateInput } from "@/components/ui/date-input";

export function ReviewPayment({ storeId, invoiceId, paymentId }: { storeId: string; invoiceId: string; paymentId: string }) {
  const confirm = useFormAction(reviewPaymentAction.bind(null, storeId, invoiceId, paymentId, true), { flash: true });
  const reject = useFormAction(reviewPaymentAction.bind(null, storeId, invoiceId, paymentId, false), { flash: true });
  return (
    <div className="grid gap-2">
      <form action={confirm.action} onSubmit={confirm.onSubmit}>
        <SubmitButton pending={confirm.pending} pendingText="Confirmando…" className="w-full">
          Confirmar pagamento
        </SubmitButton>
      </form>
      <details className="group">
        <summary className="cursor-pointer list-none text-center text-sm text-danger">Recusar…</summary>
        <form action={reject.action} onSubmit={reject.onSubmit} className="mt-2 grid gap-2">
          <Field label="Motivo da recusa" hint="O cliente vê esse motivo.">
            <Input name="reason" required maxLength={200} placeholder="Ex.: valor não caiu na conta" />
          </Field>
          <SubmitButton pending={reject.pending} pendingText="Recusando…" variant="danger">
            Recusar pagamento
          </SubmitButton>
        </form>
      </details>
      <FormMessage state={confirm.state ?? reject.state} />
    </div>
  );
}

export function RegisterPayment({ storeId, invoiceId, balance, today }: { storeId: string; invoiceId: string; balance: string; today: string }) {
  const { state, action, onSubmit, pending } = useFormAction(registerPaymentAction.bind(null, storeId, invoiceId), { flash: true });
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <Card className="grid gap-3">
      <div>
        <h2 className="font-semibold">Registrar pagamento</h2>
        <p className="text-sm text-muted">Recebeu em dinheiro ou Pix? Lance aqui. Já entra como confirmado.</p>
      </div>
      <form ref={ref} action={action} onSubmit={onSubmit} className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Valor (R$)">
            <Input name="amount" inputMode="decimal" defaultValue={balance} required />
          </Field>
          <Field label="Data">
            <DateInput name="paidOn" defaultValue={today} max={today} required />
          </Field>
        </div>
        <Field label="Forma">
          <Select name="method" defaultValue="pix">
            <option value="pix">Pix</option>
            <option value="cash">Dinheiro</option>
            <option value="other">Outro</option>
          </Select>
        </Field>
        <Field label="Observação">
          <Input name="note" maxLength={200} placeholder="Opcional" />
        </Field>
        <Field label="Comprovante" hint="Opcional. Foto ou PDF até 4 MB.">
          <FileInput name="receipt" accept="image/jpeg,image/png,image/webp,application/pdf" />
        </Field>
        <SubmitButton pending={pending}>Registrar pagamento</SubmitButton>
        <FormMessage state={state} />
      </form>
    </Card>
  );
}

export function CancelInvoice({ storeId, invoiceId }: { storeId: string; invoiceId: string }) {
  const { state, action, onSubmit, pending } = useFormAction(cancelInvoiceAction.bind(null, storeId, invoiceId), { flash: true });
  return (
    <details className="rounded-2xl border border-border px-4 py-3">
      <summary className="cursor-pointer text-sm text-danger">Cancelar fatura</summary>
      <form action={action} onSubmit={onSubmit} className="mt-3 grid gap-3">
        <p className="text-sm text-muted">As vendas voltam para a conta do cliente e podem entrar em outra fatura.</p>
        <Field label="Motivo">
          <Input name="reason" required maxLength={200} placeholder="Ex.: fatura emitida com erro" />
        </Field>
        <SubmitButton pending={pending} pendingText="Cancelando…" variant="danger">
          Cancelar fatura
        </SubmitButton>
        <FormMessage state={state} />
      </form>
    </details>
  );
}

export function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={async (e) => {
        const btn = e.currentTarget;
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copiado!";
        setTimeout(() => (btn.textContent = label), 1500);
      }}
    >
      {label}
    </Button>
  );
}
