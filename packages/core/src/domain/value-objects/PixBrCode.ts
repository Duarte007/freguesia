import { DomainError } from "../../shared/result";
import type { PixKeyType } from "../entities/Store";

/**
 * Static Pix "copia e cola" payload (BR Code, EMV QRCPS-MPM) as specified by the Banco Central.
 * https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf
 */
export interface PixPayloadInput {
  keyType: PixKeyType;
  key: string;
  receiverName: string;
  receiverCity: string;
  /** Omit for an open amount. */
  amountCents?: number | null;
  /** Up to 25 letters/digits; "***" when absent. */
  txid?: string | null;
  description?: string | null;
}

const field = (id: string, value: string): string => {
  if (value.length > 99) throw new DomainError("pix.field_too_long", "Dados do Pix longos demais.");
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
};

/** Removes accents and characters outside the allowed set; trims to max length. */
const clean = (text: string, max: number): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .,\-/]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** Normalizes the key the way banks expect it. */
export function normalizePixKey(type: PixKeyType, key: string): string {
  const k = key.trim();
  switch (type) {
    case "cpf":
    case "cnpj":
      return k.replace(/\D/g, "");
    case "phone": {
      const digits = k.replace(/\D/g, "");
      // 10-11 digits = national number (DDD + phone; DDD 55 exists). 12-13 already carry the country code.
      return `+${digits.length >= 12 && digits.startsWith("55") ? digits : `55${digits}`}`;
    }
    case "email":
      return k.toLowerCase();
    default:
      return k;
  }
}

/** CRC16-CCITT (poly 0x1021, init 0xFFFF), as required by the BR Code. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildPixPayload(input: PixPayloadInput): string {
  const key = normalizePixKey(input.keyType, input.key);
  const name = clean(input.receiverName, 25);
  const city = clean(input.receiverCity, 15);
  if (!key) throw new DomainError("pix.no_key", "A loja ainda não cadastrou a chave Pix.");
  if (!name || !city) throw new DomainError("pix.no_receiver", "A loja precisa informar nome e cidade de quem recebe o Pix.");
  if (input.amountCents !== undefined && input.amountCents !== null && (!Number.isInteger(input.amountCents) || input.amountCents <= 0)) {
    throw new DomainError("pix.invalid_amount", "Valor do Pix inválido.");
  }
  const txid = (input.txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const description = input.description ? clean(input.description, 40) : "";

  const account = field("00", "br.gov.bcb.pix") + field("01", key) + (description ? field("02", description) : "");
  const amount = input.amountCents ? field("54", `${Math.floor(input.amountCents / 100)}.${String(input.amountCents % 100).padStart(2, "0")}`) : "";
  const body =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    amount +
    field("58", "BR") +
    field("59", name) +
    field("60", city) +
    field("62", field("05", txid)) +
    "6304";
  return body + crc16(body);
}
