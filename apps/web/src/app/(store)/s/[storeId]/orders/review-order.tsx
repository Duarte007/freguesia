"use client";
import type { Order } from "@freguesia/core";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { brl, centsToInput, dateBr, dateTimeBr } from "@/lib/format";
import { itemsSummary } from "@/lib/orders";
import { useFormAction } from "@/lib/use-form-action";
import { reviewOrderAction } from "./actions";

/** A pending app order: accept as is, accept with a different fee/discount, or reject with a reason. */
export function ReviewOrderCard({ storeId, order }: { storeId: string; order: Order }) {
  const [mode, setMode] = useState<"idle" | "adjust" | "reject">("idle");
  const { state, action, onSubmit, pending } = useFormAction(reviewOrderAction.bind(null, storeId, order.id));
  if (state?.ok) return <Card className="text-sm text-success">{state.message}</Card>;
  return (
    <Card className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{order.customerName}</p>
          <p className="text-xs text-muted">
            Pedido em {dateTimeBr(order.orderedAt)}
            {order.requestedFor ? ` · para ${dateBr(order.requestedFor)}` : " · o quanto antes"}
          </p>
        </div>
        <span className="text-lg font-semibold">{brl(order.totalCents)}</span>
      </div>
      <p className="text-sm">{itemsSummary(order)}</p>
      <p className="text-xs text-muted">
        Itens {brl(order.subtotalCents)}
        {order.discountCents ? ` − desconto ${brl(order.discountCents)}` : ""} + entrega {brl(order.deliveryFeeCents)}
      </p>
      {order.notes ? <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm">Obs.: {order.notes}</p> : null}

      <form action={action} onSubmit={onSubmit} className="grid gap-3">
        {mode === "adjust" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Entrega (R$)">
              <Input name="deliveryFee" inputMode="decimal" defaultValue={centsToInput(order.deliveryFeeCents)} />
            </Field>
            <Field label="Desconto (R$)">
              <Input name="discount" inputMode="decimal" defaultValue={centsToInput(order.discountCents)} placeholder="0,00" />
            </Field>
          </div>
        ) : null}
        {mode === "reject" ? (
          <Field label="Motivo (o cliente vê)">
            <Textarea name="reason" rows={2} maxLength={300} required placeholder="Ex.: acabou a feijoada de hoje" autoFocus />
          </Field>
        ) : null}
        <FormMessage state={state} />
        {mode === "reject" ? (
          <div className="flex gap-2">
            <input type="hidden" name="decision" value="reject" />
            <SubmitButton pending={pending} variant="danger">
              Recusar pedido
            </SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setMode("idle")}>
              Voltar
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <input type="hidden" name="decision" value="accept" />
            <SubmitButton pending={pending}>{mode === "adjust" ? "Aceitar com ajustes" : "Aceitar pedido"}</SubmitButton>
            {mode === "idle" ? (
              <Button type="button" variant="secondary" onClick={() => setMode("adjust")}>
                Ajustar valores
              </Button>
            ) : null}
            <Button type="button" variant="ghost" onClick={() => setMode("reject")}>
              Recusar…
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
