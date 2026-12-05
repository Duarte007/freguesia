"use client";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { buildLabels } from "./labels";

/** Labels for Client Components. */
export function useLabels() {
  const t = useTranslations("labels");
  return useMemo(() => buildLabels(t), [t]);
}
