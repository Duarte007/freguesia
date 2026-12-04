import { DateTime, isOpenAt, type OpeningHours } from "@freguesia/core";
import { Badge } from "@/components/ui/card";

/** "Aberta agora" / "Fechada" from the weekly hours (nothing when the store did not set them). */
export function OpenBadge({ hours }: { hours: OpeningHours | null }) {
  if (!hours) return null;
  return isOpenAt(hours, DateTime.now()) ? <Badge tone="success">Aberta agora</Badge> : <Badge>Fechada</Badge>;
}
