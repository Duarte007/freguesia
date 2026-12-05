"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { OWNER_INTENT_COOKIE } from "@/lib/owner-intent";

/**
 * Remembers that the person came from "Create a store account", so the welcome step preselects
 * "I run a store". A cookie survives every sign-up step (email code, Google/Apple) without touching
 * Clerk's props. It only preselects an option: the person still chooses.
 */
export function OwnerIntent() {
  const owner = useSearchParams().get("as") === "owner";
  // the form's own page (/sign-up or /en/sign-up), not Clerk's later steps, which drop the query string
  const entry = /^(\/en)?\/sign-up\/?$/.test(usePathname());
  useEffect(() => {
    if (owner) document.cookie = `${OWNER_INTENT_COOKIE}=1; path=/; max-age=1800; samesite=lax`;
    // the plain "Create account" entry: a store choice made earlier no longer applies
    else if (entry) document.cookie = `${OWNER_INTENT_COOKIE}=; path=/; max-age=0; samesite=lax`;
  }, [owner, entry]);
  return null;
}
