"use client";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { toggleFavoriteAction } from "@/app/[locale]/(storefront)/actions";

export function FavoriteButton({ storeId, slug, favorite }: { storeId: string; slug: string; favorite: boolean }) {
  const t = useTranslations("storefront");
  const [optimistic, setOptimistic] = useOptimistic(favorite);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={optimistic}
      aria-label={optimistic ? t("unfavorite") : t("favorite")}
      title={optimistic ? t("unfavorite") : t("favorite")}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          await toggleFavoriteAction(storeId, slug, !optimistic);
        })
      }
      className="grid size-11 place-items-center rounded-full bg-surface/90 text-xl text-brand shadow-sm backdrop-blur hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill={optimistic ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
      </svg>
    </button>
  );
}
