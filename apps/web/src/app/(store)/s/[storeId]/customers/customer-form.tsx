"use client";
import type { StoreCustomer } from "@freguesia/core";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { phoneBr } from "@/lib/format";
import { saveCustomerAction } from "../actions";

export function CustomerForm({ storeId, customer, next, defaultTerm }: { storeId: string; customer?: StoreCustomer; next?: string; defaultTerm: number }) {
  const { state, action, onSubmit, pending } = useFormAction(saveCustomerAction.bind(null, storeId));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-4">
      <input type="hidden" name="id" value={customer?.id ?? ""} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Nome">
        <Input name="displayName" defaultValue={customer?.displayName} required autoFocus={!customer} placeholder="Ex.: Dona Maria (vizinha)" />
      </Field>
      <Field label="WhatsApp" hint="Para lembretes e para o cliente acessar o app depois.">
        <Input name="phone" inputMode="tel" defaultValue={phoneBr(customer?.phoneE164 ?? null)} placeholder="(31) 99999-0000" />
      </Field>
      <Field label="Email" hint="Opcional. Recebe a fatura por email.">
        <Input name="email" type="email" defaultValue={customer?.email ?? ""} placeholder="maria@email.com" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Prazo para pagar (dias)" hint={`Vazio = padrão da loja (${defaultTerm})`}>
          <Input name="paymentTermDays" inputMode="numeric" defaultValue={customer?.paymentTermDays ?? ""} placeholder={String(defaultTerm)} />
        </Field>
        <Field label="Desconto padrão (%)" hint="Vazio = sem desconto">
          <Input name="defaultDiscountPercent" inputMode="decimal" defaultValue={customer?.defaultDiscountPercent ?? ""} placeholder="0" />
        </Field>
      </div>
      <Field label="Observações">
        <Textarea name="notes" defaultValue={customer?.notes ?? ""} rows={2} placeholder="Ex.: entrega no prédio azul, apto 302" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg">{customer ? "Salvar alterações" : next === "sell" ? "Salvar e voltar para a venda" : "Cadastrar cliente"}</SubmitButton>
    </form>
  );
}
