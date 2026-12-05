"use client";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { closeMonthAction } from "./actions";
import { NoPixWarning } from "@/components/store/no-pix-warning";

export function CloseMonth({
  storeId,
  months,
  defaultMonth,
  customersWithOpenSales,
  pixReady,
}: {
  storeId: string;
  months: { value: string; label: string }[];
  defaultMonth: string;
  customersWithOpenSales: number;
  pixReady: boolean;
}) {
  const t = useTranslations("invoices");
  const { state, action, onSubmit, pending } = useFormAction(closeMonthAction.bind(null, storeId));
  return (
    <Card className="grid gap-3">
      <div>
        <h2 className="font-semibold">{t("closeMonth")}</h2>
        <p className="text-sm text-muted">
          {t("closeMonthText")} {t("customersWithOpen", { count: customersWithOpenSales })}
        </p>
      </div>
      {pixReady ? null : <NoPixWarning storeId={storeId} />}
      <form
        action={action}
        onSubmit={(e) => {
          if (!window.confirm(t("closeMonthConfirm"))) {
            e.preventDefault();
            return;
          }
          onSubmit(e);
        }}
        className="grid grid-cols-[1fr_auto] items-end gap-2"
      >
        <Field label={t("month")}>
          <Select name="month" defaultValue={defaultMonth}>
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
        <SubmitButton pending={pending} pendingText={t("issuing")} disabled={customersWithOpenSales === 0}>
          {t("issueAll")}
        </SubmitButton>
      </form>
      <FormMessage state={state} />
    </Card>
  );
}
