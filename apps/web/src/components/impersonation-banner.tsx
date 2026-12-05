"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { useTranslations } from "next-intl";

/** Sticky banner shown whenever a super admin is viewing the app as someone else. */
export function ImpersonationBanner() {
  const { actor } = useAuth();
  const { signOut } = useClerk();
  const t = useTranslations("ui");
  if (!actor) return null;
  return (
    <div role="status" className="sticky top-0 z-50 flex items-center justify-center gap-3 bg-amber-400 px-4 py-2 text-sm font-medium text-amber-950">
      <span>{t("impersonating")}</span>
      <button type="button" onClick={() => signOut({ redirectUrl: "/admin" })} className="rounded-md bg-amber-950 px-3 py-1 text-amber-50">
        {t("signOut")}
      </button>
    </div>
  );
}
