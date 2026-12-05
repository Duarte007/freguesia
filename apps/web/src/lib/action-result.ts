import { DomainError } from "@freguesia/core";
import { getLocale } from "next-intl/server";
import { translateError } from "./error-messages";

export type ActionState = { error?: string; ok?: boolean; message?: string } | undefined;

/** Turns any Server Action error into a friendly message in the user's language. */
export async function toActionError(e: unknown): Promise<ActionState> {
  // Next.js control-flow errors (redirect/notFound) must propagate
  if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
  const locale = await getLocale();
  if (e instanceof DomainError) return { error: translateError(e.message, locale) };
  console.error(e);
  return { error: translateError("Não foi possível salvar. Tente de novo.", locale) };
}

/** A message from the "actions" namespace in the user's language (success notices of Server Actions). */
export async function actionMessage(key: string, values?: Record<string, string | number>): Promise<string> {
  const { getTranslations } = await import("next-intl/server");
  return (await getTranslations("actions"))(key, values);
}

/** The first validation error (zod), in the user's language. */
export async function validationError(error: { issues: { message: string }[] }): Promise<ActionState> {
  return { error: translateError(error.issues[0]?.message ?? "Dados inválidos.", await getLocale()) };
}

/** A Portuguese source message translated to the user's language. */
export async function localized(message: string): Promise<string> {
  return translateError(message, await getLocale());
}
