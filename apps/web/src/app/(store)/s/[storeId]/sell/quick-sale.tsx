"use client";
import { DomainError, Money, priceOrder, type Discount } from "@freguesia/core";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { brl, centsToInput, parseMoneyInput } from "@/lib/format";
import { registerSaleAction, type SaleResult } from "../actions";

type Variant = { id: string; name: string; priceCents: number; isDefault: boolean };
type Product = { id: string; name: string; variants: Variant[] };
type Customer = { id: string; name: string; discountPercent: number | null };
type DiscountMode = "none" | "amount" | "percent";

function safeMoney(text: string): number | null {
  try {
    return parseMoneyInput(text);
  } catch {
    return null;
  }
}

export function QuickSale({
  storeId,
  products,
  customers,
  initialCustomerId,
  defaultDeliveryFeeCents,
}: {
  storeId: string;
  products: Product[];
  customers: Customer[];
  initialCustomerId?: string;
  defaultDeliveryFeeCents: number;
}) {
  const initialCustomer = customers.find((c) => c.id === initialCustomerId);
  const [customerId, setCustomerId] = useState(initialCustomerId ?? "");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [discountMode, setDiscountMode] = useState<DiscountMode>(initialCustomer?.discountPercent ? "percent" : "none");
  const [discountValue, setDiscountValue] = useState(initialCustomer?.discountPercent ? String(initialCustomer.discountPercent) : "");
  const [discountReason, setDiscountReason] = useState("");
  const [deliveryFee, setDeliveryFee] = useState(centsToInput(defaultDeliveryFeeCents));
  const [notes, setNotes] = useState("");
  const [state, setState] = useState<SaleResult>();
  const [pending, start] = useTransition();

  const variants = useMemo(() => new Map(products.flatMap((p) => p.variants.map((v) => [v.id, { ...v, productName: p.name }] as const))), [products]);
  const lines = useMemo(() => Object.entries(cart).filter(([, q]) => q > 0), [cart]);

  const totals = useMemo(() => {
    if (lines.length === 0) return null;
    try {
      let discount: Discount = { kind: "none" };
      if (discountMode === "amount") discount = { kind: "amount", value: Money.fromCents(safeMoney(discountValue) ?? 0) };
      if (discountMode === "percent") {
        const pct = Number(discountValue.replace(",", "."));
        discount = { kind: "percent", value: Number.isFinite(pct) ? Math.min(Math.max(pct, 0), 100) : 0 };
      }
      return priceOrder(
        lines.map(([id, q]) => ({ unitPrice: Money.fromCents(variants.get(id)?.priceCents ?? 0), quantity: q })),
        discount,
        Money.fromCents(safeMoney(deliveryFee) ?? 0),
      );
    } catch (e) {
      if (e instanceof DomainError) return null;
      throw e;
    }
  }, [lines, discountMode, discountValue, deliveryFee, variants]);

  const add = (variantId: string, delta: number) =>
    setCart((c) => ({ ...c, [variantId]: Math.max(0, (c[variantId] ?? 0) + delta) }));

  function pickCustomer(id: string) {
    setCustomerId(id);
    const c = customers.find((x) => x.id === id);
    // each customer starts with their own default discount (or none)
    if (c?.discountPercent) {
      setDiscountMode("percent");
      setDiscountValue(String(c.discountPercent));
    } else {
      setDiscountMode("none");
      setDiscountValue("");
    }
  }

  function reset() {
    setCart({});
    setDiscountReason("");
    setNotes("");
  }

  function submit() {
    setState(undefined);
    start(async () => {
      const res = await registerSaleAction(storeId, {
        storeCustomerId: customerId,
        items: lines.map(([variantId, quantity]) => ({ variantId, quantity })),
        discountMode,
        discountValue,
        discountReason,
        deliveryFee,
        notes,
      });
      setState(res);
      if (res.ok) reset();
    });
  }

  const customerName = customers.find((c) => c.id === customerId)?.name;

  return (
    <div className="grid gap-4 pb-28">
      <Field label="Cliente">
        <div className="flex gap-2">
          <Select value={customerId} onChange={(e) => pickCustomer(e.target.value)} aria-label="Cliente">
            <option value="">Escolha o cliente…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Link
            href={`/s/${storeId}/customers/new?next=sell`}
            className="grid h-11 shrink-0 place-items-center rounded-xl border border-border px-3 text-sm font-medium"
          >
            + Novo
          </Link>
        </div>
      </Field>

      <section className="grid gap-2" aria-label="Produtos">
        {products.map((p) => (
          <Card key={p.id} className="grid gap-2 p-3">
            <p className="font-medium">{p.name}</p>
            <div className="grid gap-2">
              {p.variants.map((v) => {
                const q = cart[v.id] ?? 0;
                return (
                  <div key={v.id} className="flex items-center justify-between gap-3">
                    <span className="text-sm">
                      {v.name !== "Único" ? <span className="mr-2 font-medium">{v.name}</span> : null}
                      <span className="text-muted">{brl(v.priceCents)}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      {q > 0 ? (
                        <>
                          <button
                            type="button"
                            onClick={() => add(v.id, -1)}
                            className="grid size-9 place-items-center rounded-full border border-border text-lg"
                            aria-label={`Tirar um ${p.name} ${v.name}`}
                          >
                            −
                          </button>
                          <span className="w-6 text-center font-semibold tabular-nums">{q}</span>
                        </>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => add(v.id, 1)}
                        className="grid size-9 place-items-center rounded-full bg-brand text-lg text-white"
                        aria-label={`Adicionar ${p.name} ${v.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </section>

      <details className="rounded-2xl border border-border bg-surface p-4" open={discountMode !== "none" || undefined}>
        <summary className="cursor-pointer font-medium">Desconto, entrega e observação</summary>
        <div className="mt-4 grid gap-4">
          <div className="grid grid-cols-[auto_1fr] gap-3">
            <Field label="Desconto">
              <Select value={discountMode} onChange={(e) => setDiscountMode(e.target.value as DiscountMode)}>
                <option value="none">Sem desconto</option>
                <option value="amount">Em R$</option>
                <option value="percent">Em %</option>
              </Select>
            </Field>
            {discountMode !== "none" ? (
              <Field label={discountMode === "amount" ? "Valor (R$)" : "Percentual (%)"}>
                <Input inputMode="decimal" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="0" />
              </Field>
            ) : null}
          </div>
          {discountMode !== "none" ? (
            <Field label="Motivo do desconto" hint="Opcional. Aparece no histórico.">
              <Input value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} placeholder="Ex.: cliente fiel" />
            </Field>
          ) : null}
          <Field label="Taxa de entrega (R$)" hint="Zero se o cliente buscou.">
            <Input inputMode="decimal" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Observação">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Ex.: sem cebola" />
          </Field>
        </div>
      </details>

      <FormMessage state={state} />

      <div className="fixed inset-x-0 bottom-16 z-10 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted">
              {totals
                ? [
                    `Subtotal ${brl(totals.subtotal.cents)}`,
                    totals.discount.cents ? `− ${brl(totals.discount.cents)}` : null,
                    totals.deliveryFee.cents ? `+ entrega ${brl(totals.deliveryFee.cents)}` : null,
                  ]
                    .filter(Boolean)
                    .join(" ")
                : "Nenhum item"}
            </p>
            <p className="text-xl font-semibold">{brl(totals?.total.cents ?? 0)}</p>
          </div>
          <Button size="lg" disabled={pending || !customerId || !totals} onClick={submit}>
            {pending ? "Salvando…" : customerName ? `Lançar para ${customerName.split(" ")[0]}` : "Lançar venda"}
          </Button>
        </div>
      </div>
    </div>
  );
}
