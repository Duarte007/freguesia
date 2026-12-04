"use client";
import { useTransition } from "react";
import { toggleProductAction } from "../actions";

export function ToggleActive({ storeId, productId, active }: { storeId: string; productId: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={active ? "Pausar produto" : "Reativar produto"}
      disabled={pending}
      onClick={() => start(() => toggleProductAction(storeId, productId, !active))}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${active ? "bg-success" : "bg-foreground/20"} ${pending ? "opacity-50" : ""}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition ${active ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}
