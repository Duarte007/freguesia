"use server";
import { routing } from "@/i18n/routing";
import { appContext, useCases } from "@/server/container";

/** Remembers the language on the profile, so emails and push notices go out in it. */
export async function saveLocaleAction(locale: string): Promise<void> {
  if (!(routing.locales as readonly string[]).includes(locale)) return;
  const ctx = await appContext();
  if (!ctx || ctx.impersonatorId) return;
  await useCases.setLocale().execute(ctx.user, locale as (typeof routing.locales)[number]);
}
