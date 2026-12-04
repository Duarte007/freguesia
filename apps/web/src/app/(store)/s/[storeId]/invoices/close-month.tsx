"use client";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { closeMonthAction } from "./actions";

export function CloseMonth({
  storeId,
  months,
  defaultMonth,
  customersWithOpenSales,
}: {
  storeId: string;
  months: { value: string; label: string }[];
  defaultMonth: string;
  customersWithOpenSales: number;
}) {
  const { state, action, onSubmit, pending } = useFormAction(closeMonthAction.bind(null, storeId));
  return (
    <Card className="grid gap-3">
      <div>
        <h2 className="font-semibold">Fechar o mês</h2>
        <p className="text-sm text-muted">
          Gera uma fatura para cada cliente com vendas em aberto até o fim do mês escolhido.{" "}
          {customersWithOpenSales === 0
            ? "Hoje ninguém tem vendas em aberto."
            : customersWithOpenSales === 1
              ? "1 cliente tem vendas em aberto."
              : `${customersWithOpenSales} clientes têm vendas em aberto.`}
        </p>
      </div>
      <form
        action={action}
        onSubmit={(e) => {
          if (!window.confirm("Emitir as faturas desse mês? Os clientes com email vão ser avisados.")) {
            e.preventDefault();
            return;
          }
          onSubmit(e);
        }}
        className="grid grid-cols-[1fr_auto] items-end gap-2"
      >
        <Field label="Mês">
          <Select name="month" defaultValue={defaultMonth}>
            {months.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
        <SubmitButton pending={pending} pendingText="Emitindo…" disabled={customersWithOpenSales === 0}>
          Emitir faturas
        </SubmitButton>
      </form>
      <FormMessage state={state} />
    </Card>
  );
}
