"use client";
import { useTranslations } from "next-intl";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { saveProfileAction } from "./actions";

type AccountType = "customer" | "store_owner";

/**
 * Name + phone. With `next`, it is the first-visit step and continues to that page after saving.
 * With `accountType`, that step also asks whether the person buys or runs a store (the default choice).
 */
export function ProfileForm({
  name,
  phone,
  next = null,
  submitLabel,
  accountType,
}: {
  name: string;
  phone: string;
  next?: string | null;
  submitLabel?: string;
  accountType?: AccountType;
}) {
  const t = useTranslations("profile");
  const { state, action, onSubmit, pending } = useFormAction(saveProfileAction.bind(null, next));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-3">
      {accountType ? <AccountTypeChoice defaultValue={accountType} /> : null}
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

/** Two cards: "I buy" or "I have a store". Only store accounts can create stores. */
function AccountTypeChoice({ defaultValue }: { defaultValue: AccountType }) {
  const t = useTranslations("profile");
  const options: Array<{ value: AccountType; title: string; hint: string }> = [
    { value: "customer", title: t("asCustomer"), hint: t("asCustomerHint") },
    { value: "store_owner", title: t("asOwner"), hint: t("asOwnerHint") },
  ];
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">{t("accountType")}</legend>
      {options.map((o) => (
        <label key={o.value} className="cursor-pointer">
          <input type="radio" name="accountType" value={o.value} defaultChecked={defaultValue === o.value} className="peer sr-only" />
          <span className="grid gap-0.5 rounded-xl border border-border bg-surface px-3 py-2.5 peer-checked:border-brand peer-checked:bg-brand-soft peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
            <span className="text-sm font-medium">{o.title}</span>
            <span className="text-xs text-muted">{o.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
