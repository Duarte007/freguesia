"use client";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { saveProfileAction } from "./actions";

/** Name + phone. With `next`, it is the first-visit step and continues to that page after saving. */
export function ProfileForm({
  name,
  phone,
  next = null,
  submitLabel = "Salvar",
}: {
  name: string;
  phone: string;
  next?: string | null;
  submitLabel?: string;
}) {
  const { state, action, onSubmit, pending } = useFormAction(saveProfileAction.bind(null, next));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-3">
      <Field label="Seu nome" hint="É assim que as lojas vão te ver.">
        <Input name="name" defaultValue={name} autoComplete="name" required maxLength={80} placeholder="Ex.: Maria da Silva" />
      </Field>
      <Field label="Telefone (WhatsApp)" hint="Com DDD. A loja usa para falar sobre pedidos e faturas.">
        <Input name="phone" defaultValue={phone} inputMode="tel" autoComplete="tel" required placeholder="(31) 99999-0000" />
      </Field>
      <SubmitButton pending={pending} pendingText="Salvando…">
        {submitLabel}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
