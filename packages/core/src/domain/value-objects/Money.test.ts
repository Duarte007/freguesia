import { describe, expect, it } from "vitest";
import { DomainError } from "../../shared/result";
import { Money } from "./Money";

describe("Money", () => {
  it("does cent math without floating point errors", () => {
    const a = Money.parse("0,10");
    const b = Money.parse("0.20");
    expect(a.add(b).cents).toBe(30);
    expect(Money.fromCents(1999).multiply(3).cents).toBe(5997);
    expect(Money.fromCents(1000).subtract(Money.fromCents(1500)).isNegative()).toBe(true);
  });

  it("parses English formats too", () => {
    expect(Money.parse("1,234.50").cents).toBe(123450);
    expect(Money.parse("12.5").cents).toBe(1250);
    expect(() => Money.parse("1,2,3.4.5")).toThrow();
  });

  it("parses Brazilian formats", () => {
    expect(Money.parse("R$ 1.234,56").cents).toBe(123456);
    expect(Money.parse("12").cents).toBe(1200);
    expect(Money.parse("12,5").cents).toBe(1250);
    expect(Money.parse("-3,00").cents).toBe(-300);
    expect(() => Money.parse("abc")).toThrow(DomainError);
    expect(() => Money.parse("1,234")).toThrow(DomainError);
  });

  it("formats as reais", () => {
    expect(Money.fromCents(123456).format()).toBe("R$ 1.234,56");
    expect(Money.fromCents(5).format()).toBe("R$ 0,05");
    expect(Money.fromCents(-1050).format()).toBe("-R$ 10,50");
  });

  it("computes percentages and compares values", () => {
    expect(Money.fromCents(3333).percent(10).cents).toBe(333);
    expect(Money.fromCents(1000).percent(0).isZero()).toBe(true);
    expect(() => Money.fromCents(1000).percent(120)).toThrow(DomainError);
    expect(Money.fromCents(500).min(Money.fromCents(300)).cents).toBe(300);
    expect(Money.fromCents(100).min(Money.fromCents(300)).cents).toBe(100);
    expect(Money.fromCents(2).greaterThan(Money.fromCents(1))).toBe(true);
    expect(Money.fromCents(2).equals(Money.fromCents(2))).toBe(true);
    expect(Money.sum([Money.fromCents(1), Money.fromCents(2)]).cents).toBe(3);
  });

  it("rejects invalid values", () => {
    expect(() => Money.fromCents(1.5)).toThrow(DomainError);
    expect(() => Money.fromCents(100).multiply(1.5)).toThrow(DomainError);
  });
});
