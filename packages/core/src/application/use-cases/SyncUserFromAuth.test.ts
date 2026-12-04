import { describe, expect, it } from "vitest";
import { InMemoryUsers } from "../../test/fakes";
import { SyncUserFromAuth } from "./SyncUserFromAuth";

describe("SyncUserFromAuth", () => {
  it("cria usuário novo como customer e usa o email quando falta nome", async () => {
    const repo = new InMemoryUsers();
    const user = await new SyncUserFromAuth(repo).execute({
      type: "user.created",
      user: { authUserId: "clerk_1", name: " ", email: "tia@exemplo.com", phoneE164: null },
    });
    expect(user?.name).toBe("tia");
    expect(user?.platformRole).toBe("customer");
  });

  it("atualiza perfil sem mexer na role", async () => {
    const repo = new InMemoryUsers();
    repo.rows.set("clerk_1", { id: "u-1", authUserId: "clerk_1", name: "A", email: null, phoneE164: null, platformRole: "store_owner" });
    const user = await new SyncUserFromAuth(repo).execute({
      type: "user.updated",
      user: { authUserId: "clerk_1", name: "Tia Ana", email: null, phoneE164: "+5511999999999" },
    });
    expect(user).toMatchObject({ id: "u-1", name: "Tia Ana", platformRole: "store_owner" });
  });

  it("usa um nome padrão quando não há nome nem email", async () => {
    const user = await new SyncUserFromAuth(new InMemoryUsers()).execute({
      type: "user.created",
      user: { authUserId: "clerk_2", name: "", email: null, phoneE164: null },
    });
    expect(user?.name).toBe("Sem nome");
  });

  it("marca exclusão", async () => {
    const repo = new InMemoryUsers();
    expect(await new SyncUserFromAuth(repo).execute({ type: "user.deleted", authUserId: "clerk_9" })).toBeNull();
    expect(repo.deleted).toEqual(["clerk_9"]);
  });
});
