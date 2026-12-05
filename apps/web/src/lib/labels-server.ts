import "server-only";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { buildLabels } from "./labels";

/** Labels for Server Components (memoized per request). */
export const getLabels = cache(async () => buildLabels(await getTranslations("labels")));
