import { afterEach, describe, expect, it } from "vitest";
import { DateTime, FixedClock, InvalidDateError } from "./DateTime";

afterEach(() => DateTime.resetClock());

describe("DateTime", () => {
  it("uses the injected clock and the São Paulo time zone by default", () => {
    DateTime.useClock(FixedClock.at("2026-12-01T02:30:00Z"));
    const now = DateTime.now();
    expect(now.tz).toBe("America/Sao_Paulo");
    // 02:30 UTC = 23:30 of the previous day in São Paulo (UTC-3)
    expect(now.format("YYYY-MM-DD HH:mm")).toBe("2026-11-30 23:30");
    expect(now.competenceMonth()).toBe("2026-11");
  });

  it("reads ISO without offset in the local zone and with offset as an instant", () => {
    const local = DateTime.parse("2026-12-04T10:00");
    expect(local.toISO()).toBe("2026-12-04T13:00:00.000Z");
    const utc = DateTime.parse("2026-12-04T10:00:00Z");
    expect(utc.format("HH:mm")).toBe("07:00");
  });

  it("parses Brazilian dates and rejects impossible ones", () => {
    expect(DateTime.parseBr("31/12/2026").toDateString()).toBe("2026-12-31");
    expect(() => DateTime.parseBr("31/02/2026")).toThrow(InvalidDateError);
    expect(() => DateTime.parse("não é data")).toThrow(InvalidDateError);
  });

  it("computes start and end of month in the local zone", () => {
    const d = DateTime.parse("2026-02-15T12:00");
    expect(d.startOfMonth().toISO()).toBe("2026-02-01T03:00:00.000Z");
    expect(d.endOfMonth().format("YYYY-MM-DD HH:mm:ss")).toBe("2026-02-28 23:59:59");
  });

  it("adds days, months and hours", () => {
    const d = DateTime.parse("2026-01-31");
    expect(d.addMonths(1).toDateString()).toBe("2026-02-28");
    expect(d.addDays(30).toDateString()).toBe("2026-03-02");
    expect(d.addHours(25).format("YYYY-MM-DD HH:mm")).toBe("2026-02-01 01:00");
  });

  it("compares dates and counts calendar days", () => {
    const a = DateTime.parse("2026-12-04T23:00");
    const b = DateTime.parse("2026-12-05T01:00");
    expect(a.isBefore(b)).toBe(true);
    expect(b.isAfter(a)).toBe(true);
    expect(a.isSameDay(b)).toBe(false);
    expect(b.diffInDays(a)).toBe(1);
    expect(a.equals(DateTime.parse("2026-12-05T02:00:00Z"))).toBe(true);
    expect(a.startOfDay().format("HH:mm")).toBe("00:00");
    expect(a.endOfDay().format("HH:mm")).toBe("23:59");
  });

  it("converts between time zones and epoch", () => {
    const d = DateTime.fromEpochMs(Date.UTC(2026, 11, 4, 15, 0));
    expect(d.format("HH:mm")).toBe("12:00");
    expect(d.inTimezone("UTC").format("HH:mm")).toBe("15:00");
    expect(d.toEpochMs()).toBe(Date.UTC(2026, 11, 4, 15, 0));
  });

  it("FixedClock advances in time", () => {
    const clock = FixedClock.at("2026-12-04T12:00:00Z");
    DateTime.useClock(clock);
    clock.advanceMs(60 * 60 * 1000);
    expect(DateTime.now("UTC").format("HH:mm")).toBe("13:00");
  });
});
