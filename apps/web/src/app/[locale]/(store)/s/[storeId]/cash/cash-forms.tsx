"use client";
import { useLabels } from "@/lib/labels-client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { addCashEntryAction, removeCashEntryAction } from "./actions";
import { DateInput } from "@/components/ui/date-input";

const INCOME = ["sale", "other_income"] as const;
const EXPENSE = [
  "ingredients",
  "packaging",
  "gas",
  "delivery",
  "other_expense",
] as const;

export function AddCashEntry({
  storeId,
  today,
}: {
  storeId: string;
  today: string;
}) {
  const { state, action, onSubmit, pending } = useFormAction(
    addCashEntryAction.bind(null, storeId),
  );
  const t = useTranslations("cash");
  const { CASH_CATEGORY } = useLabels();
  const [kind, setKind] = useState<"in" | "out">("out");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const categories = kind === "in" ? INCOME : EXPENSE;
  return (
    <Card className="grid gap-3">
      <h2 className="font-semibold">{t("newEntry")}</h2>
      <form
        ref={ref}
        action={action}
        onSubmit={onSubmit}
        className="grid gap-3"
      >
        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label={t("type")}
        >
          {(["out", "in"] as const).map((k) => (
            <label
              key={k}
              className={`flex h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-medium ${kind === k ? (k === "out" ? "border-danger bg-danger-soft text-danger" : "border-success bg-success-soft text-success") : "border-border"}`}
            >
              <input
                type="radio"
                name="kind"
                value={k}
                checked={kind === k}
                onChange={() => setKind(k)}
                className="sr-only"
              />
              {k === "out" ? t("expense") : t("incomeOne")}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("category")}>
            <Select name="category" key={kind} defaultValue={categories[0]}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {CASH_CATEGORY[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("amount")}>
            <Input
              name="amount"
              inputMode="decimal"
              required
              placeholder="0,00"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("date")}>
            <DateInput name="occurredOn" defaultValue={today} required />
          </Field>
          <Field label={t("description")}>
            <Input name="description" maxLength={120} placeholder={t("optional")} />
          </Field>
        </div>
        <SubmitButton pending={pending}>{t("save")}</SubmitButton>
        <FormMessage state={state} />
      </form>
    </Card>
  );
}

export function RemoveCashEntry({
  storeId,
  entryId,
}: {
  storeId: string;
  entryId: string;
}) {
  const t = useTranslations("cash");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
      <button
        type="button"
        disabled={pending}
        className="text-xs text-danger disabled:opacity-50"
        onClick={() => {
          if (window.confirm(t("deleteConfirm")))
            start(async () => {
              const r = await removeCashEntryAction(storeId, entryId);
              setError(r?.error ?? null);
            });
        }}
      >
        {pending ? t("deleting") : t("delete")}
      </button>
    </>
  );
}
