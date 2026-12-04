import dayjs, { type Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat.js";
import timezone from "dayjs/plugin/timezone.js";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(customParseFormat);

/** Fonte da hora atual. Trocável nos testes para deixar o tempo determinístico. */
export interface Clock {
  nowEpochMs(): number;
}

export const systemClock: Clock = { nowEpochMs: () => Date.now() };

/** Relógio fixo para testes. */
export class FixedClock implements Clock {
  constructor(private epochMs: number) {}
  static at(iso: string): FixedClock {
    return new FixedClock(dayjs(iso).valueOf());
  }
  nowEpochMs(): number {
    return this.epochMs;
  }
  advanceMs(ms: number): void {
    this.epochMs += ms;
  }
}

/**
 * Único ponto do sistema que manipula datas.
 * Nenhum outro arquivo deve usar `new Date()`, `Date.now()` ou importar `dayjs`
 * (garantido por regra de lint). Trocar fuso padrão ou biblioteca = mudar só aqui.
 */
export class DateTime {
  static readonly DEFAULT_TZ = "America/Sao_Paulo";
  static readonly DEFAULT_FORMAT = "DD/MM/YYYY";
  private static clock: Clock = systemClock;

  private constructor(
    private readonly value: Dayjs,
    readonly tz: string,
  ) {}

  /** Usado em testes e no composition root. */
  static useClock(clock: Clock): void {
    DateTime.clock = clock;
  }

  static resetClock(): void {
    DateTime.clock = systemClock;
  }

  static now(tz: string = DateTime.DEFAULT_TZ): DateTime {
    return new DateTime(dayjs(DateTime.clock.nowEpochMs()).tz(tz), tz);
  }

  /**
   * Converte um ISO. Se o texto tiver offset/`Z`, respeita o instante;
   * se não tiver (ex.: `2026-12-04` ou `2026-12-04T10:00`), interpreta no fuso informado.
   */
  static parse(iso: string, tz: string = DateTime.DEFAULT_TZ): DateTime {
    const hasOffset = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
    const parsed = hasOffset ? dayjs(iso).tz(tz) : dayjs.tz(iso, tz);
    if (!parsed.isValid()) throw new InvalidDateError(iso);
    return new DateTime(parsed, tz);
  }

  /** Lê uma data digitada no formato brasileiro (DD/MM/YYYY). */
  static parseBr(text: string, tz: string = DateTime.DEFAULT_TZ): DateTime {
    const parsed = dayjs.tz(text, DateTime.DEFAULT_FORMAT, tz);
    if (!parsed.isValid() || parsed.format(DateTime.DEFAULT_FORMAT) !== text) {
      throw new InvalidDateError(text);
    }
    return new DateTime(parsed, tz);
  }

  static fromEpochMs(ms: number, tz: string = DateTime.DEFAULT_TZ): DateTime {
    return new DateTime(dayjs(ms).tz(tz), tz);
  }

  inTimezone(tz: string): DateTime {
    return new DateTime(this.value.tz(tz), tz);
  }

  addDays(n: number): DateTime {
    return this.wrap(this.value.add(n, "day"));
  }

  addMonths(n: number): DateTime {
    return this.wrap(this.value.add(n, "month"));
  }

  addHours(n: number): DateTime {
    return this.wrap(this.value.add(n, "hour"));
  }

  startOfDay(): DateTime {
    return this.wrap(this.value.startOf("day"));
  }

  endOfDay(): DateTime {
    return this.wrap(this.value.endOf("day"));
  }

  startOfMonth(): DateTime {
    return this.wrap(this.value.startOf("month"));
  }

  endOfMonth(): DateTime {
    return this.wrap(this.value.endOf("month"));
  }

  isBefore(other: DateTime): boolean {
    return this.value.valueOf() < other.value.valueOf();
  }

  isAfter(other: DateTime): boolean {
    return this.value.valueOf() > other.value.valueOf();
  }

  equals(other: DateTime): boolean {
    return this.value.valueOf() === other.value.valueOf();
  }

  /** Mesmo dia no calendário do fuso desta data. */
  isSameDay(other: DateTime): boolean {
    return this.value.format("YYYY-MM-DD") === other.inTimezone(this.tz).value.format("YYYY-MM-DD");
  }

  /** Diferença em dias de calendário (this - other), no fuso desta data. */
  diffInDays(other: DateTime): number {
    const a = this.startOfDay().value;
    const b = other.inTimezone(this.tz).startOfDay().value;
    return Math.round(a.diff(b, "day", true));
  }

  /** Mês de competência no formato `YYYY-MM`, usado para agrupar vendas e faturas. */
  competenceMonth(): string {
    return this.value.format("YYYY-MM");
  }

  /** Data de calendário `YYYY-MM-DD` no fuso desta data (para colunas `date`). */
  toDateString(): string {
    return this.value.format("YYYY-MM-DD");
  }

  format(pattern: string = DateTime.DEFAULT_FORMAT): string {
    return this.value.format(pattern);
  }

  /** Instante em UTC, para gravar no banco (`timestamptz`). */
  toISO(): string {
    return this.value.utc().toISOString();
  }

  toEpochMs(): number {
    return this.value.valueOf();
  }

  private wrap(value: Dayjs): DateTime {
    return new DateTime(value, this.tz);
  }
}

export class InvalidDateError extends Error {
  constructor(readonly input: string) {
    super(`Data inválida: "${input}"`);
    this.name = "InvalidDateError";
  }
}
