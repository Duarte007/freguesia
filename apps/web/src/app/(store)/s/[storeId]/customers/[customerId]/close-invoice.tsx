"use client";
import { useState } from "react";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { closeInvoiceAction } from "../../invoices/actions";
import { DateInput } from "@/components/ui/date-input";

export function CloseInvoice({
  storeId,
  customerId,
  months,
  defaultMonth,
  termDays,
}: {
  storeId: string;
  customerId: string;
  months: { value: string; label: string }[];
  defaultMonth: string;
  termDays: number;
}) {
  const { state, action, onSubmit, pending } = useFormAction(closeInvoiceAction.bind(null, storeId));
  const [kind, setKind] = useState("none");
  return (
    <details className="rounded-2xl border border-border px-4 py-3">
      <summary className="cursor-pointer font-medium">Fechar fatura deste cliente</summary>
      <form action={action} onSubmit={onSubmit} className="mt-3 grid gap-3">
        <input type="hidden" name="storeCustomerId" value={customerId} />
        <Field label="Vendas até o fim de" hint="Entram todas as vendas em aberto até o fim desse mês.">
          <Select name="month" defaultValue={defaultMonth}>
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ajuste">
            <Select name="adjustmentKind" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="none">Nenhum</option>
              <option value="discount">Desconto</option>
              <option value="surcharge">Acréscimo</option>
            </Select>
          </Field>
          <Field label="Valor (R$)">
            <Input name="adjustment" inputMode="decimal" disabled={kind === "none"} placeholder="0,00" />
          </Field>
        </div>
        {kind !== "none" ? (
          <Field label="Motivo do ajuste">
            <Input name="adjustmentReason" required maxLength={120} placeholder="Ex.: arredondamento" />
          </Field>
        ) : null}
        <Field label="Vencimento" hint={`Em branco: daqui a ${termDays} dias (prazo do cliente).`}>
          <DateInput name="dueDate" />
        </Field>
        <SubmitButton pending={pending} pendingText="Emitindo…">
          Emitir fatura
        </SubmitButton>
        <FormMessage state={state} />
      </form>
    </details>
  );
}
