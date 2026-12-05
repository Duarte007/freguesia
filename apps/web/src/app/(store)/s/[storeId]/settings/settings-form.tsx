"use client";
import { BRAND_COLORS, CUISINES, WEEKDAYS, type Store } from "@freguesia/core";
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
      </Card>

      <Card className="grid gap-4">
        <div>
          <h2 className="font-semibold">Vitrine e pedidos</h2>
          <p className="text-sm text-muted">Como a loja aparece para quem procura e se recebe pedidos pelo app.</p>
        </div>
        <Field label="Quem pode ver a loja">
          <Select name="visibility" defaultValue={store.visibility}>
            <option value="customers_only">Só meus clientes</option>
            <option value="public">Qualquer pessoa (vitrine)</option>
          </Select>
        </Field>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="acceptsCustomerOrders" defaultChecked={store.acceptsCustomerOrders} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">Receber pedidos pelo app</span>
            <span className="text-xs text-muted">O cliente monta o pedido no cardápio e você aceita ou recusa. Pedido aceito vira venda.</span>
          </span>
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">O que você vende</legend>
          <div className="flex flex-wrap gap-2">
            {CUISINES.map((c) => (
              <label key={c.id} className="cursor-pointer">
                <input type="checkbox" name="cuisineTags" value={c.id} defaultChecked={store.cuisineTags.includes(c.id)} className="peer sr-only" />
                <span className="inline-block rounded-full border border-border px-3 py-1.5 text-sm peer-checked:border-brand peer-checked:bg-brand peer-checked:text-brand-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                  {c.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">Cor da loja</legend>
          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer" title="Padrão">
              <input type="radio" name="brandColor" value="" defaultChecked={!store.brandColor} className="peer sr-only" />
              <span className="grid h-9 place-items-center rounded-full border border-border px-3 text-sm ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                Padrão
              </span>
            </label>
            {BRAND_COLORS.map((color) => (
              <label key={color} className="cursor-pointer" title={color}>
                <input type="radio" name="brandColor" value={color} defaultChecked={store.brandColor === color} className="peer sr-only" />
                <span
                  className="block size-9 rounded-full ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-brand"
                  style={{ backgroundColor: color }}
                />
                <span className="sr-only">{color}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">Horário de funcionamento</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((d) => (
              <label key={d.value} className="cursor-pointer">
                <input type="checkbox" name="openDays" value={d.value} defaultChecked={store.openingHours?.days.includes(d.value) ?? false} className="peer sr-only" />
                <span className="grid h-9 w-11 place-items-center rounded-lg border border-border text-sm peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:font-medium peer-checked:text-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                  {d.label}
                </span>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Abre às">
              <Input type="time" name="opensAt" defaultValue={store.openingHours?.open ?? ""} />
            </Field>
            <Field label="Fecha às">
              <Input type="time" name="closesAt" defaultValue={store.openingHours?.close ?? ""} />
            </Field>
          </div>
          <p className="text-xs text-muted">Sem dias marcados, a vitrine não mostra se a loja está aberta.</p>
        </fieldset>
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
          <h2 className="font-semibold">Cobrança</h2>
          <p className="text-sm text-muted">O app cobra por você, com educação, por email e aviso no celular.</p>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="sendPaymentReminders" defaultChecked={store.sendPaymentReminders} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">Lembrar o cliente de pagar</span>
            <span className="text-xs text-muted">3 dias antes do vencimento e, se atrasar, uma vez por semana até pagar.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="autoCloseMonth" defaultChecked={store.autoCloseMonth} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">Fechar o mês sozinho</span>
            <span className="text-xs text-muted">
              No dia 1º, às 8h, o app fecha as faturas do mês anterior de todos os clientes e avisa cada um. Desligado, você fecha quando quiser
              em Faturas.
            </span>
          </span>
        </label>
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
