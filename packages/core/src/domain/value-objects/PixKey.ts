import { DomainError } from "../../shared/result";
import type { PixKeyType } from "../entities/Store";

/**
 * Pix key ("chave Pix") rules from the Banco Central DICT manual: CPF, CNPJ (numeric or the 2026
 * alphanumeric format), Brazilian phone in E.164, email up to 77 chars, or a random key (EVP, a UUID).
 */

export const PIX_KEY_TYPES: readonly PixKeyType[] = ["cpf", "cnpj", "phone", "email", "random"];

export const isPixKeyType = (v: unknown): v is PixKeyType => typeof v === "string" && (PIX_KEY_TYPES as readonly string[]).includes(v);

/** Normalizes the key the way banks expect it. Does not validate: see validatePixKey. */
export function normalizePixKey(type: PixKeyType, key: string): string {
  const k = key.trim();
  switch (type) {
    case "cpf":
      return k.replace(/\D/g, "");
    case "cnpj":
      // the alphanumeric CNPJ (from July 2026) keeps letters; the check digits are always numbers
      return k.toUpperCase().replace(/[^0-9A-Z]/g, "");
    case "phone": {
      const digits = k.replace(/\D/g, "");
      if (!digits) return "";
      // 10-11 digits = national number (DDD + phone; DDD 55 exists). 12-13 already carry the country code.
      return `+${digits.length >= 12 && digits.startsWith("55") ? digits : `55${digits}`}`;
    }
    case "email":
      return k.toLowerCase();
    case "random":
      return k.toLowerCase();
  }
}

const allSame = (s: string) => /^(.)\1*$/.test(s);

export function isValidCpf(value: string): boolean {
  const d = value.replace(/\D/g, "");
  if (d.length !== 11 || allSame(d)) return false;
  const digit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digit(9) === Number(d[9]) && digit(10) === Number(d[10]);
}

/** Numeric or alphanumeric CNPJ (12 letters/digits + 2 check digits; each char counts as its ASCII code - 48). */
export function isValidCnpj(value: string): boolean {
  const c = value.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || allSame(c)) return false;
  const val = (ch: string) => ch.charCodeAt(0) - 48;
  const digit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += val(c[i]!) * (((len - 1 - i) % 8) + 2);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return digit(12) === Number(c[12]) && digit(13) === Number(c[13]);
}

/** +55, a valid DDD (11-99, no zero) and 8 (landline) or 9 digits (mobile, starting with 9). */
export function isValidPixPhone(normalized: string): boolean {
  const m = /^\+55([1-9][1-9])(\d{8,9})$/.exec(normalized);
  if (!m) return false;
  const number = m[2]!;
  return number.length === 8 ? /^[2-5]/.test(number) : number.startsWith("9");
}

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const EVP_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const INVALID: Record<PixKeyType, [code: string, message: string]> = {
  cpf: ["pix.invalid_cpf", "CPF inválido. Confira os números."],
  cnpj: ["pix.invalid_cnpj", "CNPJ inválido. Confira os números."],
  phone: ["pix.invalid_phone", "Telefone inválido. Use DDD + número, por exemplo (31) 99999-0000."],
  email: ["pix.invalid_email", "Email inválido."],
  random: ["pix.invalid_random", "Chave aleatória inválida. Ela tem 32 letras e números, separados por traços."],
};

/** Returns the normalized key, or throws a DomainError explaining what is wrong. */
export function validatePixKey(type: PixKeyType, key: string): string {
  const k = normalizePixKey(type, key);
  if (!k) throw new DomainError("pix.no_key", "Informe a chave Pix.");
  const ok =
    type === "cpf"
      ? isValidCpf(k)
      : type === "cnpj"
        ? isValidCnpj(k)
        : type === "phone"
          ? isValidPixPhone(k)
          : type === "email"
            ? k.length <= 77 && EMAIL_RE.test(k)
            : EVP_RE.test(k);
  if (!ok) throw new DomainError(...INVALID[type]);
  return k;
}

/** Same as validatePixKey, without throwing: null when the key is valid, else the error message. */
export function pixKeyProblem(type: PixKeyType, key: string): string | null {
  try {
    validatePixKey(type, key);
    return null;
  } catch (e) {
    return e instanceof DomainError ? e.message : "Chave Pix inválida.";
  }
}

export interface PixSettings {
  pixKeyType: PixKeyType | null;
  pixKey: string | null;
  pixReceiverName: string | null;
  pixReceiverCity: string | null;
}

/** Text the BR Code accepts in name/city: no accents, letters, digits and a few signs. */
export const cleanPixText = (text: string, max: number): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .,\-/]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/**
 * Validates what the owner typed for receiving Pix. Everything empty = "no Pix yet" (allowed).
 * A key needs its type, the receiver name and the city (the bank shows them to the customer).
 */
export function parsePixSettings(input: PixSettings): PixSettings {
  const key = input.pixKey?.trim() ?? "";
  const name = input.pixReceiverName?.trim() ?? "";
  const city = input.pixReceiverCity?.trim() ?? "";
  if (!input.pixKeyType && !key) {
    if (name || city) throw new DomainError("pix.no_key", "Informe a chave Pix.");
    return { pixKeyType: null, pixKey: null, pixReceiverName: null, pixReceiverCity: null };
  }
  if (!input.pixKeyType || !key) throw new DomainError("store.pix_incomplete", "Informe o tipo e a chave Pix juntos.");
  const pixKey = validatePixKey(input.pixKeyType, key);
  if (!cleanPixText(name, 25) || !cleanPixText(city, 15)) {
    throw new DomainError("pix.no_receiver", "A loja precisa informar nome e cidade de quem recebe o Pix.");
  }
  return { pixKeyType: input.pixKeyType, pixKey, pixReceiverName: name.slice(0, 25), pixReceiverCity: city.slice(0, 15) };
}

/** True when the store can show a Pix QR code: a valid key plus receiver name and city. */
export function isPixReady(s: PixSettings): boolean {
  if (!s.pixKeyType || !s.pixKey || !s.pixReceiverName || !s.pixReceiverCity) return false;
  try {
    parsePixSettings(s);
    return true;
  } catch {
    return false;
  }
}
