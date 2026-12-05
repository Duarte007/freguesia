"use client";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { Button, LinkButton } from "@/components/ui/button";

const noop = () => () => {};

export function InviteLink({ token, customerName, storeName, phoneE164 }: { token: string; customerName: string; storeName: string; phoneE164: string | null }) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const t = useTranslations("customers");
  const [copied, setCopied] = useState(false);
  const url = `${origin}/invite/${token}`;
  const text = encodeURIComponent(t("inviteMessage", { name: customerName, store: storeName, url }));
  return (
    <div className="grid gap-2 rounded-2xl border border-dashed border-border p-4">
      <p className="font-medium">{t("inviteTitle")}</p>
      <p className="text-sm text-muted">{t("inviteText")}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? t("copied") : t("copyLink")}
        </Button>
        <LinkButton
          variant="secondary"
          target="_blank"
          href={phoneE164 ? `https://wa.me/${phoneE164.replace("+", "")}?text=${text}` : `https://wa.me/?text=${text}`}
        >
          {t("sendWhatsapp")}
        </LinkButton>
      </div>
    </div>
  );
}
