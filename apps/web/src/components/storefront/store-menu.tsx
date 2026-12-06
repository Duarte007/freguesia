"use client";
import type { StorefrontProduct } from "@freguesia/core";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonClass } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { brl } from "@/lib/format";
import { ProductThumb } from "@/components/catalog/product-thumb";
import { Stepper } from "./stepper";

interface Props {
  storeId: string;
  slug: string;
  sections: { title: string; products: StorefrontProduct[] }[];
  /** Show add-to-cart controls (the store takes app orders and the user is not part of it). */
  canOrder: boolean;
}

const variantLabel = (p: StorefrontProduct, name: string) => (p.variants.length > 1 || name !== "Único" ? name : "");

/** The store's menu; when it takes orders, every size gets a stepper and a cart card shows up at the bottom. */
export function StoreMenu({ storeId, slug, sections, canOrder }: Props) {
  const t = useTranslations("storefront");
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
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{p.name}</p>
                      {p.description ? <p className="text-sm text-muted">{p.description}</p> : null}
                    </div>
                    {/* no placeholder here: a menu of empty boxes looks unfinished to visitors */}
                    {p.imageUrl ? <ProductThumb url={p.imageUrl} name={p.name} size="md" /> : null}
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
        <>
          {/* room so the last items are not hidden behind the cart card */}
          <div className="h-24" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl px-4 pb-2">
            <div
              role="region"
              aria-label={t("cart")}
              className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 shadow-[0_8px_30px_rgb(0_0_0/0.12)]"
            >
              <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden>
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 7h12l-1 13H7L6 7z" />
                  <path d="M9 7a3 3 0 0 1 6 0" />
                </svg>
                <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold leading-5 text-brand-foreground">
                  {cart.count}
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">{t("totalWithoutDelivery")}</p>
                <p className="whitespace-nowrap font-semibold tabular-nums">
                  {brl(cart.subtotalCents)}
                  <span className="font-normal text-muted">
                    {" "}
                    / {t("itemCount", { count: cart.count })}
                  </span>
                </p>
              </div>
              <Link href={`/stores/${slug}/checkout`} className={buttonClass("primary", "md", "shrink-0 px-5")}>
                {t("viewCart")}
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
