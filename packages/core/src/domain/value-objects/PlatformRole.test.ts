import { describe, expect, it } from "vitest";
import { canAccessArea, parsePlatformRole } from "./PlatformRole";

describe("PlatformRole", () => {
  it("cai para customer quando o valor é desconhecido", () => {
    expect(parsePlatformRole("store_owner")).toBe("store_owner");
    expect(parsePlatformRole(undefined)).toBe("customer");
    expect(parsePlatformRole("hacker")).toBe("customer");
  });

  it("libera cada área só para as roles certas", () => {
    expect(canAccessArea("customer", "customer")).toBe(true);
    expect(canAccessArea("customer", "store")).toBe(false);
    expect(canAccessArea("store_owner", "store")).toBe(true);
    expect(canAccessArea("store_owner", "admin")).toBe(false);
    expect(canAccessArea("super_admin", "admin")).toBe(true);
  });
});
