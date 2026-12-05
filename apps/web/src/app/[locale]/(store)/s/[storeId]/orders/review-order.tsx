"use client";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("storeOrders");
  const [mode, setMode] = useState<"idle" | "adjust" | "reject">("idle");
  const { state, action, onSubmit, pending } = useFormAction(reviewOrderAction.bind(null, storeId, order.id));
  if (state?.ok) return <Card className="text-sm text-success">{state.message}</Card>;
  return (
    <Card className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{order.customerName}</p>
          <p className="text-xs text-muted">
            {t("orderedAt", { date: dateTimeBr(order.orderedAt) })}
            {order.requestedFor ? ` · ${t("forDate", { date: dateBr(order.requestedFor) })}` : ` · ${t("asap")}`}
          </p>
        </div>
        <span className="text-lg font-semibold">{brl(order.totalCents)}</span>
      </div>
      <p className="text-sm">{itemsSummary(order)}</p>
      <p className="text-xs text-muted">
        {t("items", { amount: brl(order.subtotalCents) })}
        {order.discountCents ? ` − ${t("discountAmount", { amount: brl(order.discountCents) })}` : ""} + {t("deliveryAmount", { amount: brl(order.deliveryFeeCents) })}
      </p>
      {order.notes ? <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm">{t("notes", { notes: order.notes })}</p> : null}

      <form action={action} onSubmit={onSubmit} className="grid gap-3">
        {mode === "adjust" ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("deliveryLabel")}>
              <Input name="deliveryFee" inputMode="decimal" defaultValue={centsToInput(order.deliveryFeeCents)} />
            </Field>
            <Field label={t("discountLabel")}>
              <Input name="discount" inputMode="decimal" defaultValue={centsToInput(order.discountCents)} placeholder="0,00" />
            </Field>
          </div>
        ) : null}
        {mode === "reject" ? (
          <Field label={t("rejectReason")}>
            <Textarea name="reason" rows={2} maxLength={300} required placeholder={t("rejectPlaceholder")} autoFocus />
          </Field>
        ) : null}
        <FormMessage state={state} />
        {mode === "reject" ? (
          <div className="flex gap-2">
            <input type="hidden" name="decision" value="reject" />
            <SubmitButton pending={pending} variant="danger">
              {t("reject")}
            </SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setMode("idle")}>
              {t("back")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <input type="hidden" name="decision" value="accept" />
            <SubmitButton pending={pending}>{mode === "adjust" ? t("acceptAdjusted") : t("accept")}</SubmitButton>
            {mode === "idle" ? (
              <Button type="button" variant="secondary" onClick={() => setMode("adjust")}>
                {t("adjust")}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" onClick={() => setMode("reject")}>
              {t("rejectEllipsis")}
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}
