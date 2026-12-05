"use client";
import { useTranslations } from "next-intl";
import { slugify } from "@freguesia/core";
import { useState } from "react";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { createStoreAction } from "./actions";

export function StoreForm() {
  const t = useTranslations("onboarding");
  const { state, action, onSubmit, pending } = useFormAction(createStoreAction);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const shownSlug = slugTouched ? slug : slugify(name);

  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-4">
      <Field label={t("storeName")}>
        <Input name="name" required autoFocus placeholder={t("storeNamePlaceholder")} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label={t("storeAddress")} hint={<>freguesia.app/l/<strong>{shownSlug || t("slugPlaceholder")}</strong></>}>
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
      <Field label={t("storeWhatsapp")} hint={t("storeWhatsappHint")}>
        <Input name="phone" inputMode="tel" placeholder="(31) 99999-0000" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("city")}>
          <Input name="city" placeholder="Belo Horizonte" />
        </Field>
        <Field label={t("neighborhood")}>
          <Input name="neighborhood" placeholder="Centro" />
        </Field>
      </div>
      <Field label={t("whoCanSee")} hint={t("canChangeLater")}>
        <Select name="visibility" defaultValue="customers_only">
          <option value="customers_only">{t("onlyMyCustomers")}</option>
          <option value="public">{t("anyone")}</option>
        </Select>
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg" pendingText={t("creating")}>{t("create")}</SubmitButton>
    </form>
  );
}
