"use client";
import { useTranslations } from "next-intl";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { saveProfileAction } from "./actions";

/** Name + phone. With `next`, it is the first-visit step and continues to that page after saving. */
export function ProfileForm({
  name,
  phone,
  next = null,
  submitLabel,
}: {
  name: string;
  phone: string;
  next?: string | null;
  submitLabel?: string;
}) {
  const t = useTranslations("profile");
  const { state, action, onSubmit, pending } = useFormAction(saveProfileAction.bind(null, next));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-3">
      <Field label={t("name")} hint={t("nameHint")}>
        <Input name="name" defaultValue={name} autoComplete="name" required maxLength={80} placeholder={t("namePlaceholder")} />
      </Field>
      <Field label={t("phone")} hint={t("phoneHint")}>
        <Input name="phone" defaultValue={phone} inputMode="tel" autoComplete="tel" required placeholder="(31) 99999-0000" />
      </Field>
      <SubmitButton pending={pending}>
        {submitLabel ?? t("save")}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
