import "server-only";
import { canAccessArea, type AppArea, type Store } from "@freguesia/core";
import { notFound, redirect } from "next/navigation";
import { appContext, type AppContext } from "./container";

/**
 * Guard para Server Components e Server Actions. A role vem do banco (fonte da verdade),
 * não do token, para não depender de token desatualizado logo após uma promoção.
 */
export async function requireArea(area: AppArea): Promise<AppContext> {
  const ctx = await appContext();
  if (!ctx) redirect("/sign-in");
  if (!canAccessArea(ctx.user.platformRole, area)) redirect(area === "store" ? "/onboarding" : "/");
  return ctx;
}

/** Exige que o usuário seja membro da loja (o RLS só devolve a loja nesse caso ou para super admin). */
export async function requireStore(storeId: string): Promise<{ ctx: AppContext; store: Store }> {
  const ctx = await requireArea("store");
  const mine = await ctx.stores.listMine();
  const store = mine.find((s) => s.id === storeId);
  if (!store) notFound();
  return { ctx, store };
}

/** Bloqueia escrita durante impersonation (modo somente leitura por padrão). */
export function assertNotImpersonating(ctx: AppContext): void {
  if (ctx.impersonatorId) throw new Error("Ação bloqueada durante impersonation (somente leitura).");
}
