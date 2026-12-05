import { DomainError } from "../../shared/result";

/** Monetary amount in integer cents, always BRL. Immutable. */
export class Money {
  private constructor(readonly cents: number) {}

  static readonly ZERO = new Money(0);

  static fromCents(cents: number): Money {
    if (!Number.isSafeInteger(cents)) {
      throw new DomainError("money.invalid", `Valor em centavos inválido: ${cents}`);
    }
    return new Money(cents);
  }

  /** Parses "12,50", "12.50" or "R$ 1.234,56" into cents. */
  static parse(text: string): Money {
    const clean = text.replace(/R\$|\s/g, "");
    // the last separator is the decimal one: "1.234,50" (pt) and "1,234.50" (en) are both accepted
    const normalized =
      clean.includes(",") && clean.lastIndexOf(".") > clean.lastIndexOf(",")
        ? clean.replace(/,/g, "")
        : clean.includes(",")
          ? clean.replace(/\./g, "").replace(",", ".")
          : clean;
    if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) {
      throw new DomainError("money.invalid", `Valor inválido: "${text}"`);
    }
    const [int = "0", dec = ""] = normalized.replace("-", "").split(".");
    const cents = Number(int) * 100 + Number(dec.padEnd(2, "0"));
    return new Money(normalized.startsWith("-") ? -cents : cents);
  }

  add(other: Money): Money {
    return Money.fromCents(this.cents + other.cents);
  }

  subtract(other: Money): Money {
    return Money.fromCents(this.cents - other.cents);
  }

  multiply(quantity: number): Money {
    if (!Number.isInteger(quantity)) {
      throw new DomainError("money.invalid_quantity", "Quantidade deve ser inteira");
    }
    return Money.fromCents(this.cents * quantity);
  }

  /** Percentage with half-up rounding. */
  percent(pct: number): Money {
    if (pct < 0 || pct > 100) {
      throw new DomainError("money.invalid_percent", "Percentual deve estar entre 0 e 100");
    }
    return Money.fromCents(Math.round((this.cents * pct) / 100));
  }

  min(other: Money): Money {
    return this.cents <= other.cents ? this : other;
  }

  isZero(): boolean {
    return this.cents === 0;
  }

  isNegative(): boolean {
    return this.cents < 0;
  }

  greaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }

  static sum(values: Money[]): Money {
    return values.reduce((acc, v) => acc.add(v), Money.ZERO);
  }

  /** Brazilian format: "R$ 1.234,56". */
  format(): string {
    const abs = Math.abs(this.cents);
    const int = Math.floor(abs / 100)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const dec = (abs % 100).toString().padStart(2, "0");
    return `${this.cents < 0 ? "-" : ""}R$ ${int},${dec}`;
  }
}
