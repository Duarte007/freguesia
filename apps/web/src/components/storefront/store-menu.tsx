"use client";
import type { StorefrontProduct } from "@freguesia/core";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { brl } from "@/lib/format";
import { Stepper } from "./stepper";

interface Props {
  storeId: string;
  slug: string;
  sections: { title: string; products: StorefrontProduct[] }[];
  /** Show add-to-cart controls (the store takes app orders and the user is not part of it). */
  canOrder: boolean;
}

const variantLabel = (p: StorefrontProduct, name: string) => (p.variants.length > 1 || name !== "Único" ? name : "");

/** The store's menu; when it takes orders, every size gets a stepper and a cart bar shows up. */
export function StoreMenu({ storeId, slug, sections, canOrder }: Props) {
  const cart = useCart(storeId);
  return (
    <>
      <div className="grid gap-6">
        {sections.map((s) => (
          <section key={s.title} className="grid gap-2" aria-labelledby={`sec-${s.title}`}>
            <h2 id={`sec-${s.title}`} className="text-lg font-semibold">
              {s.title}
            </h2>
            <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
              {s.products.map((p) => (
                <li key={p.id} className="grid gap-2 p-4">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    {p.description ? <p className="text-sm text-muted">{p.description}</p> : null}
                  </div>
                  <ul className="grid gap-2">
                    {p.variants.map((v) => (
                      <li key={v.id} className="flex min-h-11 items-center justify-between gap-3">
                        <span className="text-sm">
                          {variantLabel(p, v.name) ? <span className="mr-2 text-muted">{v.name}</span> : null}
                          <span className="font-semibold">{brl(v.priceCents)}</span>
                        </span>
                        {canOrder && cart.ready ? (
                          <Stepper
                            label={`${p.name} ${variantLabel(p, v.name)}`.trim()}
                            value={cart.quantityOf(v.id)}
                            onChange={(n) =>
                              cart.setQuantity({ variantId: v.id, productName: p.name, variantName: v.name, priceCents: v.priceCents }, n)
                            }
                          />
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {canOrder && cart.count > 0 ? (
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 px-4">
          <Link href={`/stores/${slug}/checkout`} className={buttonClass("primary", "lg", "mx-auto flex w-full max-w-xl justify-between shadow-lg")}>
            <span>
              Ver pedido · {cart.count} {cart.count === 1 ? "item" : "itens"}
            </span>
            <span>{brl(cart.subtotalCents)}</span>
          </Link>
        </div>
      ) : null}
    </>
  );
}
