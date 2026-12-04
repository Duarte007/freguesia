"use client";
import type { Store } from "@freguesia/core";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { centsToInput, phoneBr } from "@/lib/format";
import { updateStoreAction } from "../actions";

export function SettingsForm({ store }: { store: Store }) {
  const { state, action, onSubmit, pending } = useFormAction(updateStoreAction.bind(null, store.id));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-5">
      <Card className="grid gap-4">
        <h2 className="font-semibold">Loja</h2>
        <Field label="Nome">
          <Input name="name" defaultValue={store.name} required />
        </Field>
        <Field label="Descrição" hint="Aparece na vitrine.">
          <Textarea name="description" defaultValue={store.description ?? ""} rows={2} placeholder="Ex.: Marmitas caseiras de segunda a sexta" />
        </Field>
        <Field label="WhatsApp da loja">
          <Input name="phone" inputMode="tel" defaultValue={phoneBr(store.phone)} placeholder="(31) 99999-0000" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Cidade">
            <Input name="city" defaultValue={store.city ?? ""} />
          </Field>
          <Field label="Bairro">
            <Input name="neighborhood" defaultValue={store.neighborhood ?? ""} />
          </Field>
        </div>
        <Field label="Quem pode ver a loja">
          <Select name="visibility" defaultValue={store.visibility}>
            <option value="customers_only">Só meus clientes</option>
            <option value="public">Qualquer pessoa (vitrine)</option>
          </Select>
        </Field>
      </Card>

      <Card className="grid gap-4">
        <div>
          <h2 className="font-semibold">Pix para receber</h2>
          <p className="text-sm text-muted">Vai na fatura do cliente, com QR Code e copia e cola.</p>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Field label="Tipo">
            <Select name="pixKeyType" defaultValue={store.pixKeyType ?? ""}>
              <option value="">Nenhum</option>
              <option value="cpf">CPF</option>
              <option value="cnpj">CNPJ</option>
              <option value="phone">Telefone</option>
              <option value="email">Email</option>
              <option value="random">Aleatória</option>
            </Select>
          </Field>
          <Field label="Chave">
            <Input name="pixKey" defaultValue={store.pixKey ?? ""} placeholder="Sua chave Pix" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nome de quem recebe" hint="Até 25 letras">
            <Input name="pixReceiverName" maxLength={25} defaultValue={store.pixReceiverName ?? ""} />
          </Field>
          <Field label="Cidade de quem recebe" hint="Até 15 letras">
            <Input name="pixReceiverCity" maxLength={15} defaultValue={store.pixReceiverCity ?? ""} />
          </Field>
        </div>
      </Card>

      <Card className="grid gap-4">
        <h2 className="font-semibold">Padrões das vendas</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prazo para pagar (dias)" hint="Cada cliente pode ter o seu.">
            <Input name="defaultPaymentTermDays" inputMode="numeric" defaultValue={store.defaultPaymentTermDays} required />
          </Field>
          <Field label="Taxa de entrega (R$)" hint="Sugerida em cada venda.">
            <Input name="defaultDeliveryFee" inputMode="decimal" defaultValue={centsToInput(store.defaultDeliveryFeeCents)} placeholder="0,00" />
          </Field>
        </div>
      </Card>

      <Card className="grid gap-3">
        <div>
          <h2 className="font-semibold">Comprovantes</h2>
          <p className="text-sm text-muted">
            Todo comprovante enviado pelo cliente é conferido sozinho: valor, data, quem recebeu e se já foi usado antes.
          </p>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="autoConfirmReceipts" defaultChecked={store.autoConfirmReceipts} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">Confirmar sozinho quando tudo bater</span>
            <span className="text-xs text-muted">
              Só quando o comprovante passa em todas as conferências. Os outros continuam esperando você. Comprovante não é prova
              absoluta: confira o extrato de vez em quando.
            </span>
          </span>
        </label>
      </Card>

      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg">Salvar ajustes</SubmitButton>
    </form>
  );
}
