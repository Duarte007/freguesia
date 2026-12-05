import { describe, expect, it } from "vitest";
import type { AdminRepository, AdminUserRow } from "../ports/AdminRepository";
import { FakeDirectory } from "../../test/fakes";
import { ChangeUserRole, SetStoreStatus, StartImpersonation } from "./AdminConsole";

const ze: AdminUserRow & { authUserId: string } = {
  id: "u-ze",
  authUserId: "user_ze",
  name: "Zé",
  email: "ze@x.com",
  platformRole: "customer",
  createdAt: "2026-12-01T00:00:00Z",
  storesCount: 0,
};

function fakeAdmin() {
  const log: string[] = [];
  const repo: AdminRepository = {
    overview: async () => {
      throw new Error("unused");
    },
    searchUsers: async () => [ze],
    findUser: async (id) => (id === ze.id ? ze : id === "u-admin2" ? { ...ze, id, authUserId: "user_a2", platformRole: "super_admin" } : null),
    storesOwnedBy: async () => [],
    setUserRole: async (id, role, reason) => void log.push(`role ${id} ${role} ${reason}`),
    setStoreStatus: async (id, status, reason) => void log.push(`store ${id} ${status} ${reason}`),
    logImpersonation: async (id) => void log.push(`impersonate ${id}`),
    auditLog: async () => [],
  };
  return { repo, log };
}

describe("admin console", () => {
  it("changes the role in the database, then mirrors it to the directory", async () => {
    const { repo, log } = fakeAdmin();
    const dir = new FakeDirectory();
    await new ChangeUserRole(repo, dir).execute("u-ze", "store_owner", "  vai vender  ");
    expect(log).toEqual(["role u-ze store_owner vai vender"]);
    expect(dir.calls).toEqual([["user_ze", "store_owner"]]);
  });

  it("keeps the database change when the directory is down", async () => {
    const { repo, log } = fakeAdmin();
    const dir = new FakeDirectory();
    dir.setPlatformRole = async () => {
      throw new Error("clerk down");
    };
    await new ChangeUserRole(repo, dir).execute("u-ze", "store_owner");
    expect(log).toHaveLength(1);
  });

  it("rejects unknown users and roles", async () => {
    const { repo } = fakeAdmin();
    await expect(new ChangeUserRole(repo, new FakeDirectory()).execute("nope", "customer")).rejects.toThrow("não encontrado");
    await expect(new ChangeUserRole(repo, new FakeDirectory()).execute("u-ze", "hacker" as never)).rejects.toThrow("Papel inválido");
  });

  it("requires a reason to suspend, not to reactivate", async () => {
    const { repo, log } = fakeAdmin();
    const uc = new SetStoreStatus(repo);
    await expect(uc.execute("s1", "suspended", "  ")).rejects.toThrow("motivo");
    await expect(uc.execute("s1", "suspended", "x".repeat(501))).rejects.toThrow("muito longo");
    await uc.execute("s1", "suspended", "Golpe");
    await uc.execute("s1", "active");
    expect(log).toEqual(["store s1 suspended Golpe", "store s1 active null"]);
  });

  it("logs nothing when the directory refuses the ticket", async () => {
    const { repo, log } = fakeAdmin();
    const dir = new FakeDirectory();
    dir.createImpersonationTicket = async () => {
      throw new Error("quota");
    };
    await expect(new StartImpersonation(repo, dir).execute("user_admin", "u-ze")).rejects.toThrow("quota");
    expect(log).toEqual([]);
  });

  it("logs the impersonation and returns the sign-in ticket", async () => {
    const { repo, log } = fakeAdmin();
    const uc = new StartImpersonation(repo, new FakeDirectory());
    expect(await uc.execute("user_admin", "u-ze")).toBe("ticket:user_ze:user_admin");
    expect(log).toEqual(["impersonate u-ze"]);
    await expect(uc.execute("user_admin", "u-admin2")).rejects.toThrow("outro super admin");
    await expect(uc.execute("user_ze", "u-ze")).rejects.toThrow("própria conta");
  });
});
