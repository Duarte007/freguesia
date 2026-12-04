"use client";
import { slugify } from "@freguesia/core";
import { useState } from "react";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { createStoreAction } from "./actions";

export function StoreForm() {
  const { state, action, onSubmit, pending } = useFormAction(createStoreAction);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const shownSlug = slugTouched ? slug : slugify(name);

  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-4">
      <Field label="Nome da loja">
        <Input name="name" required autoFocus placeholder="Ex.: Marmitas da Tia Ana" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Endereço da loja" hint={<>freguesia.app/l/<strong>{shownSlug || "sua-loja"}</strong></>}>
        <Input
          name="slug"
          placeholder="marmitas-da-tia"
          value={shownSlug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(slugify(e.target.value));
          }}
        />
      </Field>
      <Field label="WhatsApp da loja" hint="Opcional. Aparece para os seus clientes.">
        <Input name="phone" inputMode="tel" placeholder="(31) 99999-0000" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cidade">
          <Input name="city" placeholder="Belo Horizonte" />
        </Field>
        <Field label="Bairro">
          <Input name="neighborhood" placeholder="Centro" />
        </Field>
      </div>
      <Field label="Quem pode ver a loja" hint="Você pode mudar depois.">
        <Select name="visibility" defaultValue="customers_only">
          <option value="customers_only">Só meus clientes</option>
          <option value="public">Qualquer pessoa (vitrine)</option>
        </Select>
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg" pendingText="Criando loja…">Criar minha loja</SubmitButton>
    </form>
  );
}
