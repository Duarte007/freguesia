import { DomainError } from "../../shared/result";

/**
 * Normalizes a Brazilian phone number to E.164 (+55 + area code + number).
 * Accepts "(31) 99999-0000", "31999990000", "+55 31 99999-0000". Empty becomes null.
 */
export function normalizePhoneBr(input: string | null | undefined): string | null {
  if (!input || !input.trim()) return null;
  const digits = input.replace(/\D/g, "");
  // an international number typed with its own country code is kept as is
  if (input.trim().startsWith("+") && !digits.startsWith("55")) {
    if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) {
      throw new DomainError("phone.invalid", "Telefone inválido: informe DDD + número.");
    }
    return `+${digits}`;
  }
  const national = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (national.length < 10 || national.length > 11) {
    throw new DomainError("phone.invalid", "Telefone inválido: informe DDD + número.");
  }
  return `+55${national}`;
}

/** "+5531999990000" -> "(31) 99999-0000". */
export function formatPhoneBr(e164: string | null): string {
  if (!e164) return "";
  if (!e164.startsWith("+55")) return e164; // international: shown as stored, and typed back the same way
  const n = e164.replace(/^\+55/, "");
  const ddd = n.slice(0, 2);
  const rest = n.slice(2);
  const split = rest.length === 9 ? 5 : 4;
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}
