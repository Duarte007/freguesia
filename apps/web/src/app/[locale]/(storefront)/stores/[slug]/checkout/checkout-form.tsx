"use client";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useState, useTransition } from "react";
import { Card, EmptyState } from "@/components/ui/card";
import { Field, FormMessage, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Stepper } from "@/components/storefront/stepper";
import type { ActionState } from "@/lib/action-result";
import { type CartLine, useCart } from "@/lib/cart";
import { brl } from "@/lib/format";
import { placeOrderAction } from "../../../actions";
import { DateInput } from "@/components/ui/date-input";

interface Props {
  storeId: string;
  slug: string;
  storeName: string;
  /** Current menu: prices shown here are today's, not the ones saved in the cart. */
  menu: Omit<CartLine, "quantity">[];
  deliveryFeeCents: number;
  minDate: string;
  maxDate: string;
}

const asapOrDate = (value: string, today: string): string | null => (!value || value <= today ? null : value);

export function CheckoutForm({ storeId, slug, storeName, menu, deliveryFeeCents, minDate, maxDate }: Props) {
  const t = useTranslations("checkout");
  const cart = useCart(storeId);
  const router = useRouter();
  const [state, setState] = useState<ActionState>();
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);

  // Today's menu decides: reprice every line and drop what left the menu.
  const byId = new Map(menu.map((m) => [m.variantId, m]));
  const lines = cart.lines.flatMap((l) => {
    const m = byId.get(l.variantId);
    return m ? [{ ...m, quantity: l.quantity }] : [];
  });
  const dropped = cart.lines.length - lines.length;
  const subtotalCents = lines.reduce((a, l) => a + l.priceCents * l.quantity, 0);

  if (sent) return <Card role="status">{t("sent")}</Card>;
  if (!cart.ready) return <div className="h-40 animate-pulse rounded-2xl bg-foreground/5" />;
  if (lines.length === 0)
    return (
      <EmptyState
        title={t("empty")}
        action={
          <Link href={`/stores/${slug}`} className="text-sm font-medium text-brand">
            {t("seeMenu")}
          </Link>
        }
      >
        {t("emptyHint", { store: storeName })}
      </EmptyState>
    );

  const submit = (form: FormData) => {
    start(async () => {
      const res = await placeOrderAction(storeId, {
        items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
        // today (the default) or blank means "as soon as possible": sent as null, so an order opened
        // before midnight and sent after it is not rejected as a past date
        requestedFor: asapOrDate(String(form.get("requestedFor") || ""), minDate),
        notes: String(form.get("notes") || "").trim() || null,
      });
      if (res.orderId) {
        setSent(true);
        cart.clear();
        router.push(`/c/orders?placed=${res.orderId}`);
      } else setState(res);
    });
  };

  return (
    <form action={submit} className="grid gap-4">
      {dropped > 0 ? (
        <p role="status" className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900">
          {t("dropped", { count: dropped })}
        </p>
      ) : null}
      <Card className="divide-y divide-border p-0">
        {lines.map((l) => (
          <div key={l.variantId} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {l.productName}
                {l.variantName !== "Único" ? <span className="text-muted"> {l.variantName}</span> : null}
              </p>
              <p className="text-sm text-muted">{brl(l.priceCents * l.quantity)}</p>
            </div>
            <Stepper label={`${l.productName} ${l.variantName}`} value={l.quantity} onChange={(n) => cart.setQuantity(l, n)} />
          </div>
        ))}
      </Card>

      <Card className="grid gap-1 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">{t("items")}</span>
          <span>{brl(subtotalCents)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">{t("delivery")}</span>
          <span>{deliveryFeeCents > 0 ? brl(deliveryFeeCents) : t("free")}</span>
        </div>
        <div className="flex justify-between pt-1 text-base font-semibold">
          <span>{t("total")}</span>
          <span>{brl(subtotalCents + deliveryFeeCents)}</span>
        </div>
        <p className="text-xs text-muted">{t("billingNote")}</p>
      </Card>

      <Field label={t("when")} hint={t("whenHint")}>
        <DateInput name="requestedFor" min={minDate} max={maxDate} defaultValue={minDate} />
      </Field>
      <Field label={t("notes")}>
        <Textarea name="notes" rows={2} maxLength={500} placeholder={t("notesPlaceholder")} />
      </Field>

      <FormMessage state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t("sending") : t("send", { total: brl(subtotalCents + deliveryFeeCents) })}
      </Button>
      <p className="text-center text-xs text-muted">{t("confirmNote", { store: storeName })}</p>
    </form>
  );
}
