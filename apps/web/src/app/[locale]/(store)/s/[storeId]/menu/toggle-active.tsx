"use client";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toggleProductAction } from "../actions";

export function ToggleActive({ storeId, productId, active }: { storeId: string; productId: string; active: boolean }) {
  const t = useTranslations("menu");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={active ? t("pause") : t("reactivate")}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setError(null);
          const res = await toggleProductAction(storeId, productId, !active);
          if (res?.error) setError(res.error);
        })
      }
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${active ? "bg-success" : "bg-foreground/20"} ${pending ? "opacity-50" : ""}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition ${active ? "left-[22px]" : "left-0.5"}`} />
    </button>
      {error ? (
        <span role="alert" className="max-w-48 text-right text-xs text-danger">
          {error}
        </span>
      ) : null}
    </span>
  );
}
