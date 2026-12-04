import { CUISINES, type StorefrontStore } from "@freguesia/core";
import Link from "next/link";
import { Badge } from "@/components/ui/card";
import { brl } from "@/lib/format";
import { OpenBadge } from "./open-badge";
import { StoreAvatar } from "./store-avatar";

const cuisineLabel = (id: string) => CUISINES.find((c) => c.id === id)?.label ?? id;

export function StoreCard({ store }: { store: StorefrontStore }) {
  const place = [store.neighborhood, store.city].filter(Boolean).join(", ");
  return (
    <Link
      href={`/stores/${store.slug}`}
      className="flex gap-3 rounded-2xl border border-border bg-surface p-3 transition hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-brand"
    >
      <StoreAvatar name={store.name} color={store.brandColor} />
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate font-semibold">{store.name}</p>
          {store.isFavorite ? (
            <span className="text-brand" aria-label="Favorita" title="Favorita">
              ♥
            </span>
          ) : null}
        </div>
        <p className="truncate text-sm text-muted">
          {[store.cuisineTags.map(cuisineLabel).join(" · "), place].filter(Boolean).join(" — ") || store.description || " "}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <OpenBadge hours={store.openingHours} />
          {store.minPriceCents !== null ? <span className="text-xs text-muted">a partir de {brl(store.minPriceCents)}</span> : null}
          {store.acceptsCustomerOrders ? <Badge tone="brand">Pedido pelo app</Badge> : null}
        </div>
      </div>
    </Link>
  );
}
