import "server-only";
import { canAccessArea, DomainError, type AppArea, type Store } from "@freguesia/core";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { appContext, type AppContext } from "./container";

/**
 * Guard for Server Components and Server Actions. The role comes from the database (source of truth),
 * not the token, so a stale token right after a promotion doesn't matter.
 */
export async function requireArea(area: AppArea): Promise<AppContext> {
  const ctx = await appContext();
  if (!ctx) redirect("/sign-in");
  // name and phone first (support sessions only look around, so they are not asked)
  if (!ctx.profileComplete && !ctx.impersonatorId) redirect(await welcomeUrl());
  // customers never reach the store area (no "create store" for them): back to the home screen
  if (!canAccessArea(ctx.user.platformRole, area)) redirect("/");
  return ctx;
}

/** The profile step, coming back to the page that asked for it (path set by the proxy). */
async function welcomeUrl(): Promise<string> {
  const path = (await headers()).get("x-pathname");
  return path && path.startsWith("/") && !path.startsWith("//") && path !== "/welcome"
    ? `/welcome?next=${encodeURIComponent(path)}`
    : "/welcome";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Requires store membership. A super admin who is not a member can open any store in read-only
 * mode (support): RLS lets them read every store, and `readOnly` blocks writes in Server Actions.
 */
export const requireStore = cache(async function requireStore(
  storeId: string,
): Promise<{ ctx: AppContext; store: Store; readOnly: boolean }> {
  if (!UUID.test(storeId)) notFound();
  const ctx = await requireArea("store");
  const mine = await ctx.stores.listMine();
  const own = mine.find((s) => s.id === storeId);
  if (own) return { ctx, store: own, readOnly: false };
  if (ctx.user.platformRole === "super_admin") {
    const store = await ctx.stores.findById(storeId);
    if (store) return { ctx, store, readOnly: true };
  }
  notFound();
});

/** Like requireStore, for writes: blocks impersonation and the super admin's read-only view. */
export async function requireStoreForWrite(storeId: string): Promise<{ ctx: AppContext; store: Store }> {
  const { ctx, store, readOnly } = await requireStore(storeId);
  assertNotImpersonating(ctx);
  if (readOnly) throw new DomainError("forbidden", "Modo de visualização do admin: alterações não são permitidas.");
  return { ctx, store };
}

/** Blocks writes while impersonating (read-only by default). */
export function assertNotImpersonating(ctx: AppContext): void {
  if (ctx.impersonatorId) throw new DomainError("forbidden", "Modo de suporte (vendo como outro usuário): nada pode ser alterado.");
}
