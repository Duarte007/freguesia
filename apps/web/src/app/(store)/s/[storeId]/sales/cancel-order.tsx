"use client";
import { useTransition } from "react";
import { cancelOrderAction } from "../actions";

export function CancelOrder({ storeId, orderId, label }: { storeId: string; orderId: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-xs text-danger disabled:opacity-50"
      onClick={() => {
        if (window.confirm(`Cancelar a venda de ${label}? Ela sai da conta do cliente.`)) start(() => cancelOrderAction(storeId, orderId));
      }}
    >
      {pending ? "Cancelando…" : "Cancelar venda"}
    </button>
  );
}
