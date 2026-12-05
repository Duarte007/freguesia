"use client";
import { useTranslations } from "next-intl";
import { slugify } from "@freguesia/core";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { PixFields } from "@/components/store/pix-fields";
import { useFormAction } from "@/lib/use-form-action";
import { createStoreAction } from "./actions";

/** Two steps in one form: the store, then "how you get paid" (Pix, skippable). Step 1 stays mounted so its inputs post. */
export function StoreForm() {
  const t = useTranslations("onboarding");
  const { state, action, onSubmit, pending } = useFormAction(createStoreAction);
  const [step, setStep] = useState<1 | 2>(1);
  // the Pix step mounts on first visit (to pick up the city typed in step 1) and then stays, so "Back" keeps its fields
  const [pixVisited, setPixVisited] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [city, setCity] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const shownSlug = slugTouched ? slug : slugify(name);
  const stepOne = useRef<HTMLDivElement>(null);

  const next = () => {
    const invalid = stepOne.current?.querySelector<HTMLInputElement>("input:invalid");
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    setStep(2);
    setPixVisited(true);
  };

  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{t("stepOf", { step, total: 2 })}</p>
      <div ref={stepOne} className={step === 1 ? "grid gap-4" : "hidden"}>
        <Field label={t("storeName")}>
          <Input name="name" required minLength={2} autoFocus placeholder={t("storeNamePlaceholder")} value={name} onChange={(e) => setName(e.target.value)} />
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
            <Input name="city" placeholder="Belo Horizonte" value={city} onChange={(e) => setCity(e.target.value)} />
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
        <Button type="button" size="lg" onClick={next}>
          {t("continue")}
        </Button>
      </div>

      {pixVisited ? (
        <div className={step === 2 ? "grid gap-4" : "hidden"}>
          <div className="grid gap-1">
            <h2 className="text-xl font-semibold">{t("pixStepTitle")}</h2>
            <p className="text-sm text-muted">{t("pixStepText")}</p>
          </div>
          <PixFields defaultCity={city} allowNone={false} />
          <FormMessage state={state} />
          <p className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{t("pixSkipWarning")}</p>
          <SubmitButton pending={pending} size="lg" pendingText={t("creating")} name="intent" value="create">
            {t("create")}
          </SubmitButton>
          <div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="ghost" onClick={() => setStep(1)} disabled={pending}>
              {t("back")}
            </Button>
            <Button type="submit" variant="secondary" name="intent" value="skip" formNoValidate disabled={pending}>
              {t("skipPix")}
            </Button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
