import "server-only";
import { auth } from "@clerk/nextjs/server";
import { canAccessArea, parsePlatformRole, type AppArea, type PlatformRole } from "@freguesia/core";
import { redirect } from "next/navigation";

export interface CurrentSession {
  authUserId: string;
  role: PlatformRole;
  /** Preenchido quando um super admin está vendo o app como outra pessoa. */
  impersonatorId: string | null;
}

export async function currentSession(): Promise<CurrentSession | null> {
  const { userId, sessionClaims, actor } = await auth();
  if (!userId) return null;
  return {
    authUserId: userId,
    role: parsePlatformRole((sessionClaims as { platformRole?: unknown } | null)?.platformRole),
    impersonatorId: (actor as { sub?: string } | undefined)?.sub ?? null,
  };
}

/** Guard para Server Components e Server Actions. O proxy faz a primeira barreira; isto é a segunda. */
export async function requireArea(area: AppArea): Promise<CurrentSession> {
  const session = await currentSession();
  if (!session) redirect("/sign-in");
  if (!canAccessArea(session.role, area)) redirect(area === "store" ? "/onboarding" : "/");
  return session;
}

/** Bloqueia escrita durante impersonation (modo somente leitura por padrão). */
export function assertNotImpersonating(session: CurrentSession): void {
  if (session.impersonatorId) throw new Error("Ação bloqueada durante impersonation (somente leitura).");
}
