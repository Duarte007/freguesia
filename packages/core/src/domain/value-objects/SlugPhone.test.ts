import { describe, expect, it } from "vitest";
import { formatPhoneBr, normalizePhoneBr } from "./Phone";
import { assertSlug, slugify } from "./Slug";

describe("slug", () => {
  it("gera slug sem acento e sem símbolos", () => {
    expect(slugify("  Marmitas da Tiá! ")).toBe("marmitas-da-tia");
    expect(slugify("Lanches & Cia --- 2")).toBe("lanches-cia-2");
  });
  it("valida slug", () => {
    expect(assertSlug("loja-1")).toBe("loja-1");
    expect(() => assertSlug("ab")).toThrow();
    expect(() => assertSlug("Loja")).toThrow();
  });
});

describe("telefone", () => {
  it("normaliza formatos brasileiros para E.164", () => {
    expect(normalizePhoneBr("(31) 99999-0000")).toBe("+5531999990000");
    expect(normalizePhoneBr("+55 31 3333-4444")).toBe("+553133334444");
    expect(normalizePhoneBr("")).toBeNull();
    expect(normalizePhoneBr(null)).toBeNull();
    expect(() => normalizePhoneBr("12345")).toThrow(/Telefone/);
  });
  it("formata para exibição", () => {
    expect(formatPhoneBr("+5531999990000")).toBe("(31) 99999-0000");
    expect(formatPhoneBr("+553133334444")).toBe("(31) 3333-4444");
    expect(formatPhoneBr(null)).toBe("");
  });
});
