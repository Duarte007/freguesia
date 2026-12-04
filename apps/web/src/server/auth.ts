import "server-only";
import { canAccessArea, type AppArea, type Store } from "@freguesia/core";
import { notFound, redirect } from "next/navigation";
import { appContext, type AppContext } from "./container";

/**
 * Guard for Server Components and Server Actions. The role comes from the database (source of truth),
 * not the token, so a stale token right after a promotion doesn't matter.
 */
export async function requireArea(area: AppArea): Promise<AppContext> {
  const ctx = await appContext();
  if (!ctx) redirect("/sign-in");
  if (!canAccessArea(ctx.user.platformRole, area)) redirect(area === "store" ? "/onboarding" : "/");
  return ctx;
}

/** Requires store membership (RLS only returns the store to members or super admins). */
export async function requireStore(storeId: string): Promise<{ ctx: AppContext; store: Store }> {
  const ctx = await requireArea("store");
  const mine = await ctx.stores.listMine();
  const store = mine.find((s) => s.id === storeId);
  if (!store) notFound();
  return { ctx, store };
}

/** Blocks writes while impersonating (read-only by default). */
export function assertNotImpersonating(ctx: AppContext): void {
  if (ctx.impersonatorId) throw new Error("Action blocked while impersonating (read-only).");
}
