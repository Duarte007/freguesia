import { describe, expect, it } from "vitest";
import { buildPixPayload, crc16, normalizePixKey } from "./PixBrCode";

describe("PixBrCode", () => {
  it("matches the Banco Central example (random key, no amount)", () => {
    expect(
      buildPixPayload({
        keyType: "random",
        key: "123e4567-e12b-12d1-a456-426655440000",
        receiverName: "Fulano de Tal",
        receiverCity: "BRASILIA",
      }),
    ).toBe(
      "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D",
    );
  });

  it("adds the amount, strips accents and limits name/city", () => {
    const p = buildPixPayload({
      keyType: "phone",
      key: "(31) 98888-1234",
      receiverName: "Ana Souza da Conceição Ribeiro Lima",
      receiverCity: "São José dos Campos",
      amountCents: 5240,
      txid: "FAT-12",
    });
    expect(p).toContain("0114+5531988881234");
    expect(p).toContain("540552.40");
    expect(p).toContain("5925Ana Souza da Conceicao Ri");
    expect(p).toContain("6015Sao Jose dos Ca");
    expect(p).toContain("62090505FAT12");
    expect(p.slice(-4)).toBe(crc16(p.slice(0, -4)));
  });

  it("normalizes keys", () => {
    expect(normalizePixKey("cpf", "123.456.789-09")).toBe("12345678909");
    expect(normalizePixKey("email", " Tia@Email.com ")).toBe("tia@email.com");
    expect(normalizePixKey("phone", "+55 31 98888-1234")).toBe("+5531988881234");
    expect(normalizePixKey("phone", "(55) 99999-1234")).toBe("+5555999991234");
    expect(normalizePixKey("phone", "55 55 99999-1234")).toBe("+5555999991234");
  });

  it("requires key, receiver and a positive amount", () => {
    expect(() => buildPixPayload({ keyType: "email", key: "", receiverName: "A", receiverCity: "B" })).toThrow();
    expect(() => buildPixPayload({ keyType: "email", key: "a@b.c", receiverName: "", receiverCity: "B" })).toThrow();
    expect(() => buildPixPayload({ keyType: "email", key: "a@b.c", receiverName: "A", receiverCity: "B", amountCents: -1 })).toThrow();
  });
});
