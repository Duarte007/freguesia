"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cancelMyOrderAction } from "./actions";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  if (!confirming)
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(true)}>
        Cancelar pedido
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm">Cancelar este pedido?</span>
      <Button
        type="button"
        variant="danger"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await cancelMyOrderAction(orderId);
            if (res?.error) setError(res.error);
          })
        }
      >
        Sim, cancelar
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)}>
        Não
      </Button>
      {error ? <p role="alert" className="w-full text-sm text-danger">{error}</p> : null}
    </div>
  );
}
