import { DomainError } from "@freguesia/core";

export type ActionState = { error?: string; ok?: boolean; message?: string } | undefined;

/** Converte qualquer erro de uma Server Action numa mensagem amigável. */
export function toActionError(e: unknown): ActionState {
  if (e instanceof DomainError) return { error: e.message };
  // Erros do Next (redirect/notFound) precisam subir
  if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
  console.error(e);
  return { error: "Não foi possível salvar. Tente de novo." };
}
