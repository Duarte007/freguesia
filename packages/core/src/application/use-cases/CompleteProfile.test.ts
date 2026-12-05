import { describe, expect, it } from "vitest";
import { FakeDirectory, InMemoryUsers } from "../../test/fakes";
import { isProfileComplete, placeholderNames } from "../../domain/entities/User";
import { CompleteProfile, splitName } from "./CompleteProfile";

const seed = () => {
  const users = new InMemoryUsers();
  users.rows.set("clerk_1", { id: "u-1", authUserId: "clerk_1", name: "maria+app", email: "maria+app@x.com", phoneE164: null, platformRole: "customer", locale: "pt" });
  return { users, directory: new FakeDirectory(), user: users.rows.get("clerk_1")! };
};

describe("CompleteProfile", () => {
  it("saves the name and the normalized phone, and mirrors the name to the provider", async () => {
    const { users, directory, user } = seed();
    const saved = await new CompleteProfile(users, directory).execute(user, { name: "  Maria   da Silva ", phone: "(31) 99999-0000" });
    expect(saved).toMatchObject({ name: "Maria da Silva", phoneE164: "+5531999990000" });
    expect(directory.names).toEqual([["clerk_1", "Maria", "da Silva"]]);
  });

  it("requires a name and a valid phone", async () => {
    const { users, directory, user } = seed();
    const uc = new CompleteProfile(users, directory);
    await expect(uc.execute(user, { name: " ", phone: "31999990000" })).rejects.toThrow("Informe seu nome.");
    await expect(uc.execute(user, { name: "Maria", phone: "" })).rejects.toThrow("Informe seu telefone com DDD.");
    await expect(uc.execute(user, { name: "Maria", phone: "1234" })).rejects.toThrow("Telefone inválido");
    expect(directory.names).toEqual([]);
  });

  it("only rewrites store names that are placeholders", async () => {
    const { users, directory, user } = seed();
    let seen: string[] = [];
    const orig = users.completeProfile.bind(users);
    users.completeProfile = async (id, input) => ((seen = input.placeholderNames), orig(id, input));
    await new CompleteProfile(users, directory).execute(user, { name: "Maria", phone: "31999990000" });
    expect(seen).toEqual(["maria+app", "Sem nome"]);
  });

  it("knows when the profile is complete", () => {
    expect(placeholderNames(null)).toEqual(["Sem nome"]);
    expect(isProfileComplete({ name: "maria+app", email: "maria+app@x.com", phoneE164: "+5531999990000" })).toBe(false);
    expect(isProfileComplete({ name: "Maria", email: "maria+app@x.com", phoneE164: null })).toBe(false);
    expect(isProfileComplete({ name: "Maria", email: "maria+app@x.com", phoneE164: "+5531999990000" })).toBe(true);
  });

  it("splits single and compound names", () => {
    expect(splitName("Maria")).toEqual({ firstName: "Maria", lastName: "" });
    expect(splitName("Ana Paula Souza")).toEqual({ firstName: "Ana", lastName: "Paula Souza" });
  });
});
