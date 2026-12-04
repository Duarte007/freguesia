"use client";

import { useAuth, useClerk } from "@clerk/nextjs";

/** Sticky banner shown whenever a super admin is viewing the app as someone else. */
export function ImpersonationBanner() {
  const { actor } = useAuth();
  const { signOut } = useClerk();
  if (!actor) return null;
  return (
    <div role="status" className="sticky top-0 z-50 flex items-center justify-center gap-3 bg-amber-400 px-4 py-2 text-sm font-medium text-amber-950">
      <span>Você está vendo o app como outro usuário (somente leitura).</span>
      <button type="button" onClick={() => signOut({ redirectUrl: "/admin" })} className="rounded-md bg-amber-950 px-3 py-1 text-amber-50">
        Sair
      </button>
    </div>
  );
}
