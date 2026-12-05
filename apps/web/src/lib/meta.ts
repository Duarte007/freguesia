import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/** `export const generateMetadata = metaTitle("ns", "key")`: a translated page title. */
export const metaTitle =
  (namespace: string, key: string) =>
  async (): Promise<Metadata> => ({ title: (await getTranslations(namespace))(key) });
