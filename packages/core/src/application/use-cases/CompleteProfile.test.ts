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

  it("makes a store owner on the first visit when the person runs a store", async () => {
    const { users, directory, user } = seed();
    const saved = await new CompleteProfile(users, directory).execute(user, { name: "Maria", phone: "31999990000", accountType: "store_owner" });
    expect(saved.platformRole).toBe("store_owner");
    expect(users.rows.get("clerk_1")?.platformRole).toBe("store_owner");
    expect(directory.calls).toEqual([["clerk_1", "store_owner"]]);
  });

  it("keeps buyers as customers", async () => {
    const { users, directory, user } = seed();
    const saved = await new CompleteProfile(users, directory).execute(user, { name: "Maria", phone: "31999990000", accountType: "customer" });
    expect(saved.platformRole).toBe("customer");
    expect(directory.calls).toEqual([]);
  });

  it("never changes the role once the profile is complete, nor demotes owners or admins", async () => {
    const { users, directory, user } = seed();
    const uc = new CompleteProfile(users, directory);
    const done = await uc.execute(user, { name: "Maria", phone: "31999990000" });
    const again = await uc.execute(done, { name: "Maria", phone: "31999990000", accountType: "store_owner" });
    expect(again.platformRole).toBe("customer");
    // even if the name goes back to a placeholder, the choice is not offered again
    const placeholder = await uc.execute(done, { name: "maria+app", phone: "31999990000" });
    const sneaky = await uc.execute(placeholder, { name: "Maria", phone: "31999990000", accountType: "store_owner" });
    expect(sneaky.platformRole).toBe("customer");
    users.rows.set("clerk_9", { id: "u-9", authUserId: "clerk_9", name: "ana", email: "ana@x.com", phoneE164: null, platformRole: "super_admin", locale: "pt" });
    const admin = users.rows.get("clerk_9")!;
    expect((await uc.execute(admin, { name: "Ana", phone: "31999990000", accountType: "customer" })).platformRole).toBe("super_admin");
    expect(directory.calls).toEqual([]);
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
