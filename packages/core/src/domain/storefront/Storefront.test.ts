import { describe, expect, it } from "vitest";
import { DateTime } from "../../shared/date";
import { describeOpeningHours, isOpenAt, menuSections, parseOpeningHours } from "./Storefront";

const at = (iso: string) => DateTime.parse(iso);

describe("opening hours", () => {
  it("parses valid hours and rejects malformed ones", () => {
    expect(parseOpeningHours({ days: [5, 1, 1, 9], open: "11:00", close: "14:00" })).toEqual({ days: [1, 5], open: "11:00", close: "14:00" });
    expect(parseOpeningHours({ days: [], open: "11:00", close: "14:00" })).toBeNull();
    expect(parseOpeningHours({ days: [1], open: "25:00", close: "14:00" })).toBeNull();
    expect(parseOpeningHours({ days: [1], open: "10:00", close: "10:00" })).toBeNull();
    expect(parseOpeningHours(null)).toBeNull();
  });

  it("knows when the store is open, including past midnight", () => {
    const lunch = { days: [1, 2, 3, 4, 5], open: "11:00", close: "14:00" };
    // 2026-12-07 is a Monday
    expect(isOpenAt(lunch, at("2026-12-07T12:00:00-03:00"))).toBe(true);
    expect(isOpenAt(lunch, at("2026-12-07T14:00:00-03:00"))).toBe(false);
    expect(isOpenAt(lunch, at("2026-12-06T12:00:00-03:00"))).toBe(false); // Sunday
    const night = { days: [5, 6], open: "18:00", close: "02:00" };
    expect(isOpenAt(night, at("2026-12-11T23:30:00-03:00"))).toBe(true); // Friday
    expect(isOpenAt(night, at("2026-12-13T01:00:00-03:00"))).toBe(true); // Sunday early, from Saturday
    expect(isOpenAt(night, at("2026-12-14T01:00:00-03:00"))).toBe(false); // Monday early
  });

  it("describes the hours in Portuguese", () => {
    expect(describeOpeningHours({ days: [1, 2, 3, 4, 5], open: "11:00", close: "14:00" })).toBe("Seg a Sex, 11:00 às 14:00");
    expect(describeOpeningHours({ days: [1, 3, 5], open: "18:00", close: "23:00" })).toBe("Seg, Qua e Sex, 18:00 às 23:00");
    expect(describeOpeningHours({ days: [0, 1, 2, 3, 4, 5, 6], open: "08:00", close: "18:00" })).toBe("Todos os dias, 08:00 às 18:00");
    expect(describeOpeningHours({ days: [6], open: "08:00", close: "12:00" })).toBe("Sáb, 08:00 às 12:00");
  });
});

describe("menuSections", () => {
  it("groups by category and puts the rest last", () => {
    const p = (id: string, categoryId: string | null) => ({ id, categoryId, name: id, description: null, imageUrl: null, variants: [] });
    const s = menuSections({ categories: [{ id: "a", name: "Marmitas" }, { id: "b", name: "Vazia" }], products: [p("1", "a"), p("2", null)] });
    expect(s.map((x) => [x.title, x.products.length])).toEqual([["Marmitas", 1], ["Outros", 1]]);
    expect(menuSections({ categories: [], products: [p("1", null)] })[0]!.title).toBe("Cardápio");
  });
});
