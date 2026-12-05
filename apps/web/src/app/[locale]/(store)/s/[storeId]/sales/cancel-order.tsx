"use client";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { cancelOrderAction } from "../actions";

export function CancelOrder({ storeId, orderId, label }: { storeId: string; orderId: string; label: string }) {
  const t = useTranslations("sales");
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-xs text-danger disabled:opacity-50"
      onClick={() => {
        if (window.confirm(t("cancelConfirm", { label }))) start(() => cancelOrderAction(storeId, orderId));
      }}
    >
      {pending ? t("canceling") : t("cancel")}
    </button>
  );
}
