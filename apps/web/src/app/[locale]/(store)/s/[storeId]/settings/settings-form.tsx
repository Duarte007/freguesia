"use client";
import { useLabels } from "@/lib/labels-client";
import { useTranslations } from "next-intl";
import { BRAND_COLORS, CUISINES, type Store } from "@freguesia/core";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { centsToInput, phoneBr } from "@/lib/format";
import { updateStoreAction } from "../actions";

export function SettingsForm({ store }: { store: Store }) {
  const t = useTranslations("settings");
  const to = useTranslations("onboarding");
  const labels = useLabels();
  const { state, action, onSubmit, pending } = useFormAction(updateStoreAction.bind(null, store.id));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-5">
      <Card className="grid gap-4">
        <h2 className="font-semibold">{t("store")}</h2>
        <Field label={t("name")}>
          <Input name="name" defaultValue={store.name} required />
        </Field>
        <Field label={t("description")} hint={t("descriptionHint")}>
          <Textarea name="description" defaultValue={store.description ?? ""} rows={2} placeholder={t("descriptionPlaceholder")} />
        </Field>
        <Field label={to("storeWhatsapp")}>
          <Input name="phone" inputMode="tel" defaultValue={phoneBr(store.phone)} placeholder="(31) 99999-0000" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={to("city")}>
            <Input name="city" defaultValue={store.city ?? ""} />
          </Field>
          <Field label={to("neighborhood")}>
            <Input name="neighborhood" defaultValue={store.neighborhood ?? ""} />
          </Field>
        </div>
      </Card>

      <Card className="grid gap-4">
        <div>
          <h2 className="font-semibold">{t("storefrontTitle")}</h2>
          <p className="text-sm text-muted">{t("storefrontText")}</p>
        </div>
        <Field label={to("whoCanSee")}>
          <Select name="visibility" defaultValue={store.visibility}>
            <option value="customers_only">{to("onlyMyCustomers")}</option>
            <option value="public">{to("anyone")}</option>
          </Select>
        </Field>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="acceptsCustomerOrders" defaultChecked={store.acceptsCustomerOrders} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">{t("acceptOrders")}</span>
            <span className="text-xs text-muted">{t("acceptOrdersText")}</span>
          </span>
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">{t("whatYouSell")}</legend>
          <div className="flex flex-wrap gap-2">
            {CUISINES.map((c) => (
              <label key={c.id} className="cursor-pointer">
                <input type="checkbox" name="cuisineTags" value={c.id} defaultChecked={store.cuisineTags.includes(c.id)} className="peer sr-only" />
                <span className="inline-block rounded-full border border-border px-3 py-1.5 text-sm peer-checked:border-brand peer-checked:bg-brand peer-checked:text-brand-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                  {labels.cuisine(c.id)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">{t("brandColor")}</legend>
          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer" title={t("default")}>
              <input type="radio" name="brandColor" value="" defaultChecked={!store.brandColor} className="peer sr-only" />
              <span className="grid h-9 place-items-center rounded-full border border-border px-3 text-sm ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                {t("default")}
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
          <legend className="mb-1.5 text-sm font-medium">{t("openingHours")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {labels.dayShort.map((label, value) => (
              <label key={value} className="cursor-pointer">
                <input type="checkbox" name="openDays" value={value} defaultChecked={store.openingHours?.days.includes(value) ?? false} className="peer sr-only" />
                <span className="grid h-9 w-11 place-items-center rounded-lg border border-border text-sm peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:font-medium peer-checked:text-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                  {label}
                </span>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("opensAt")}>
              <Input type="time" name="opensAt" defaultValue={store.openingHours?.open ?? ""} />
            </Field>
            <Field label={t("closesAt")}>
              <Input type="time" name="closesAt" defaultValue={store.openingHours?.close ?? ""} />
            </Field>
          </div>
          <p className="text-xs text-muted">{t("noDaysHint")}</p>
        </fieldset>
      </Card>

      <Card className="grid gap-4">
        <div>
          <h2 className="font-semibold">{t("pixTitle")}</h2>
          <p className="text-sm text-muted">{t("pixText")}</p>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3">
          <Field label={t("pixType")}>
            <Select name="pixKeyType" defaultValue={store.pixKeyType ?? ""}>
              <option value="">{t("none")}</option>
              <option value="cpf">CPF</option>
              <option value="cnpj">CNPJ</option>
              <option value="phone">{t("phone")}</option>
              <option value="email">Email</option>
              <option value="random">{t("random")}</option>
            </Select>
          </Field>
          <Field label={t("pixKey")}>
            <Input name="pixKey" defaultValue={store.pixKey ?? ""} placeholder={t("pixKeyPlaceholder")} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("receiverName")} hint={t("upTo", { count: 25 })}>
            <Input name="pixReceiverName" maxLength={25} defaultValue={store.pixReceiverName ?? ""} />
          </Field>
          <Field label={t("receiverCity")} hint={t("upTo", { count: 15 })}>
            <Input name="pixReceiverCity" maxLength={15} defaultValue={store.pixReceiverCity ?? ""} />
          </Field>
        </div>
      </Card>

      <Card className="grid gap-4">
        <h2 className="font-semibold">{t("saleDefaults")}</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("termDays")} hint={t("termDaysHint")}>
            <Input name="defaultPaymentTermDays" inputMode="numeric" defaultValue={store.defaultPaymentTermDays} required />
          </Field>
          <Field label={t("deliveryFee")} hint={t("deliveryFeeHint")}>
            <Input name="defaultDeliveryFee" inputMode="decimal" defaultValue={centsToInput(store.defaultDeliveryFeeCents)} placeholder="0,00" />
          </Field>
        </div>
      </Card>

      <Card className="grid gap-3">
        <div>
          <h2 className="font-semibold">{t("billingTitle")}</h2>
          <p className="text-sm text-muted">{t("billingText")}</p>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="sendPaymentReminders" defaultChecked={store.sendPaymentReminders} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">{t("reminders")}</span>
            <span className="text-xs text-muted">{t("remindersText")}</span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="autoCloseMonth" defaultChecked={store.autoCloseMonth} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">{t("autoClose")}</span>
            <span className="text-xs text-muted">
              {t("autoCloseText")}
            </span>
          </span>
        </label>
      </Card>

      <Card className="grid gap-3">
        <div>
          <h2 className="font-semibold">{t("receiptsTitle")}</h2>
          <p className="text-sm text-muted">
            {t("receiptsText")}
          </p>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-border p-3">
          <input type="checkbox" name="autoConfirmReceipts" defaultChecked={store.autoConfirmReceipts} className="mt-1 size-4 accent-[var(--brand)]" />
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">{t("autoConfirm")}</span>
            <span className="text-xs text-muted">
              {t("autoConfirmText")}
            </span>
          </span>
        </label>
      </Card>

      <FormMessage state={state} />
      <SubmitButton pending={pending} size="lg">{t("save")}</SubmitButton>
    </form>
  );
}
