"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { CASH_CATEGORY } from "@/lib/invoice";
import { useFormAction } from "@/lib/use-form-action";
import { addCashEntryAction, removeCashEntryAction } from "./actions";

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
  const [kind, setKind] = useState<"in" | "out">("out");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  const categories = kind === "in" ? INCOME : EXPENSE;
  return (
    <Card className="grid gap-3">
      <h2 className="font-semibold">Novo lançamento</h2>
      <form
        ref={ref}
        action={action}
        onSubmit={onSubmit}
        className="grid gap-3"
      >
        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label="Tipo"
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
              {k === "out" ? "Despesa" : "Entrada"}
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Categoria">
            <Select name="category" key={kind} defaultValue={categories[0]}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {CASH_CATEGORY[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Valor (R$)">
            <Input
              name="amount"
              inputMode="decimal"
              required
              placeholder="0,00"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">
            <Input
              name="occurredOn"
              type="date"
              defaultValue={today}
              required
            />
          </Field>
          <Field label="Descrição">
            <Input name="description" maxLength={120} placeholder="Opcional" />
          </Field>
        </div>
        <SubmitButton pending={pending}>Salvar lançamento</SubmitButton>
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
          if (window.confirm("Apagar este lançamento?"))
            start(async () => {
              const r = await removeCashEntryAction(storeId, entryId);
              setError(r?.error ?? null);
            });
        }}
      >
        {pending ? "Apagando…" : "Apagar"}
      </button>
    </>
  );
}
