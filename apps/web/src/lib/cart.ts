"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";

/** One line of the cart, with the name/price shown when it was added (the database reprices on order). */
export interface CartLine {
  variantId: string;
  productName: string;
  variantName: string;
  priceCents: number;
  quantity: number;
}

const key = (storeId: string) => `freguesia:cart:${storeId}`;
const CHANGE = "freguesia:cart";

function parse(raw: string | null): CartLine[] {
  try {
    const lines = raw ? (JSON.parse(raw) as CartLine[]) : [];
    return Array.isArray(lines) ? lines.filter((l) => l && typeof l.variantId === "string" && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange); // other tabs
  window.addEventListener(CHANGE, onChange); // this tab
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

/** Cart kept per store in localStorage, shared between the store page and checkout (and across tabs). */
export function useCart(storeId: string) {
  // the raw string is a stable snapshot; null on the server means "not loaded yet"
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key(storeId)) ?? "",
    () => null,
  );
  const ready = raw !== null;
  const lines = useMemo(() => parse(raw), [raw]);

  const save = useCallback(
    (next: CartLine[]) => {
      const clean = next.filter((l) => l.quantity > 0);
      if (clean.length) localStorage.setItem(key(storeId), JSON.stringify(clean));
      else localStorage.removeItem(key(storeId));
      window.dispatchEvent(new Event(CHANGE));
    },
    [storeId],
  );

  const setQuantity = useCallback(
    (line: Omit<CartLine, "quantity">, quantity: number) => {
      const q = Math.max(0, Math.min(99, quantity));
      const current = parse(localStorage.getItem(key(storeId)));
      const i = current.findIndex((l) => l.variantId === line.variantId);
      if (i >= 0) current[i] = { ...current[i]!, ...line, quantity: q };
      else current.push({ ...line, quantity: q });
      save(current);
    },
    [save, storeId],
  );

  const clear = useCallback(() => save([]), [save]);
  const count = lines.reduce((a, l) => a + l.quantity, 0);
  const subtotalCents = lines.reduce((a, l) => a + l.priceCents * l.quantity, 0);
  const quantityOf = (variantId: string) => lines.find((l) => l.variantId === variantId)?.quantity ?? 0;
  return { lines, ready, setQuantity, save, clear, count, subtotalCents, quantityOf };
}
