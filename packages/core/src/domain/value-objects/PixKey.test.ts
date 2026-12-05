import { describe, expect, it } from "vitest";
import { isPixReady, isValidCnpj, isValidCpf, parsePixSettings, pixKeyProblem, validatePixKey } from "./PixKey";

describe("PixKey", () => {
  it("checks CPF digits", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("1234")).toBe(false);
  });

  it("checks numeric and alphanumeric CNPJ digits", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-80")).toBe(false);
    // example published by the Receita Federal for the alphanumeric CNPJ
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true);
    expect(isValidCnpj("12ABC34501DE34")).toBe(false);
    expect(isValidCnpj("00.000.000/0000-00")).toBe(false);
  });

  it("normalizes valid keys of every type", () => {
    expect(validatePixKey("cpf", "529.982.247-25")).toBe("52998224725");
    expect(validatePixKey("cnpj", "12.abc.345/01de-35")).toBe("12ABC34501DE35");
    expect(validatePixKey("phone", "(31) 98888-1234")).toBe("+5531988881234");
    expect(validatePixKey("phone", "+55 31 3333-4444")).toBe("+553133334444");
    expect(validatePixKey("email", " Tia.Ana@Email.com ")).toBe("tia.ana@email.com");
    expect(validatePixKey("random", "123E4567-E12B-12D1-A456-426655440000")).toBe("123e4567-e12b-12d1-a456-426655440000");
  });

  it("explains what is wrong", () => {
    expect(pixKeyProblem("phone", "98888-1234")).toMatch(/Telefone inválido/);
    expect(pixKeyProblem("phone", "(01) 98888-1234")).toMatch(/Telefone inválido/);
    expect(pixKeyProblem("phone", "(31) 88888-1234")).toMatch(/Telefone inválido/);
    expect(pixKeyProblem("email", "ana@email")).toMatch(/Email inválido/);
    expect(pixKeyProblem("random", "abc")).toMatch(/aleatória/);
    expect(pixKeyProblem("cpf", "")).toMatch(/Informe a chave/);
    expect(pixKeyProblem("cpf", "529.982.247-25")).toBeNull();
  });

  it("parses the settings: all empty means no Pix, a key needs name and city", () => {
    const empty = { pixKeyType: null, pixKey: null, pixReceiverName: null, pixReceiverCity: null };
    expect(parsePixSettings({ ...empty, pixKey: "  " })).toEqual(empty);
    expect(() => parsePixSettings({ ...empty, pixReceiverName: "Ana" })).toThrow(/chave Pix/);
    expect(() => parsePixSettings({ ...empty, pixKeyType: "cpf", pixKey: "529.982.247-25" })).toThrow(/nome e cidade/);
    expect(
      parsePixSettings({ pixKeyType: "cpf", pixKey: "529.982.247-25", pixReceiverName: " Ana ", pixReceiverCity: "BH" }),
    ).toEqual({ pixKeyType: "cpf", pixKey: "52998224725", pixReceiverName: "Ana", pixReceiverCity: "BH" });
  });

  it("says when a store is ready to receive Pix", () => {
    expect(isPixReady({ pixKeyType: "phone", pixKey: "+5531988881234", pixReceiverName: "Ana", pixReceiverCity: "BH" })).toBe(true);
    expect(isPixReady({ pixKeyType: null, pixKey: null, pixReceiverName: null, pixReceiverCity: null })).toBe(false);
    expect(isPixReady({ pixKeyType: "cpf", pixKey: "123", pixReceiverName: "Ana", pixReceiverCity: "BH" })).toBe(false);
    expect(isPixReady({ pixKeyType: "cpf", pixKey: "52998224725", pixReceiverName: "Ana", pixReceiverCity: null })).toBe(false);
  });
});
