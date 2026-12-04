"use client";
import { useState, useSyncExternalStore } from "react";
import { Button, LinkButton } from "@/components/ui/button";

const noop = () => () => {};

export function InviteLink({ token, customerName, storeName, phoneE164 }: { token: string; customerName: string; storeName: string; phoneE164: string | null }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const url = `${origin}/invite/${token}`;
  const text = encodeURIComponent(`Oi, ${customerName}! Acompanhe suas compras na ${storeName} pelo app: ${url}`);
  return (
    <div className="grid gap-2 rounded-2xl border border-dashed border-border p-4">
      <p className="font-medium">Convidar para o app</p>
      <p className="text-sm text-muted">Com o link, o cliente vê o histórico, quanto deve e as faturas. O link vale uma vez.</p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? "Copiado!" : "Copiar link"}
        </Button>
        <LinkButton
          variant="secondary"
          target="_blank"
          href={phoneE164 ? `https://wa.me/${phoneE164.replace("+", "")}?text=${text}` : `https://wa.me/?text=${text}`}
        >
          Enviar no WhatsApp
        </LinkButton>
      </div>
    </div>
  );
}
