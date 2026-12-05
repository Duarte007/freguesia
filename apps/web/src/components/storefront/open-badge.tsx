import { DateTime, isOpenAt, type OpeningHours } from "@freguesia/core";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/card";

/** "Aberta agora" / "Fechada" from the weekly hours (nothing when the store did not set them). */
export async function OpenBadge({ hours }: { hours: OpeningHours | null }) {
  if (!hours) return null;
  const t = await getTranslations("storefront");
  return isOpenAt(hours, DateTime.now()) ? <Badge tone="success">{t("openNow")}</Badge> : <Badge>{t("closed")}</Badge>;
}
