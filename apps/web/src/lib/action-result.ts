import { DomainError } from "@freguesia/core";

export type ActionState = { error?: string; ok?: boolean; message?: string } | undefined;

/** Turns any Server Action error into a friendly message. */
export function toActionError(e: unknown): ActionState {
  if (e instanceof DomainError) return { error: e.message };
  // Next.js control-flow errors (redirect/notFound) must propagate
  if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
  console.error(e);
  return { error: "Não foi possível salvar. Tente de novo." };
}
