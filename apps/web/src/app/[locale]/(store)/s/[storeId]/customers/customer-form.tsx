"use client";
import { useTranslations } from "next-intl";
import type { StoreCustomer } from "@freguesia/core";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { phoneBr } from "@/lib/format";
import { saveCustomerAction } from "../actions";

export function CustomerForm({ storeId, customer, next, defaultTerm }: { storeId: string; customer?: StoreCustomer; next?: string; defaultTerm: number }) {
  const t = useTranslations("customers");
  const { state, action, onSubmit, pending } = useFormAction(saveCustomerAction.bind(null, storeId));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-4">
      <input type="hidden" name="id" value={customer?.id ?? ""} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label={t("name")}>
        <Input name="displayName" defaultValue={customer?.displayName} required autoFocus={!customer} placeholder={t("namePlaceholder")} />
      </Field>
      <Field label="WhatsApp" hint={t("whatsappHint")}>
        <Input name="phone" inputMode="tel" defaultValue={phoneBr(customer?.phoneE164 ?? null)} placeholder="(31) 99999-0000" />
      </Field>
      <Field label="Email" hint={t("emailHint")}>
        <Input name="email" type="email" defaultValue={customer?.email ?? ""} placeholder="maria@email.com" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("termDays")} hint={t("termDaysHint", { days: defaultTerm })}>
          <Input name="paymentTermDays" inputMode="numeric" defaultValue={customer?.paymentTermDays ?? ""} placeholder={String(defaultTerm)} />
        </Field>
        <Field label={t("defaultDiscount")} hint={t("defaultDiscountHint")}>
          <Input name="defaultDiscountPercent" inputMode="decimal" defaultValue={customer?.defaultDiscountPercent ?? ""} placeholder="0" />
        </Field>
      </div>
      <Field label={t("notes")}>
        <Textarea name="notes" defaultValue={customer?.notes ?? ""} rows={2} placeholder={t("notesPlaceholder")} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg">{customer ? t("saveChanges") : next === "sell" ? t("saveAndBack") : t("addCustomer")}</SubmitButton>
    </form>
  );
}
