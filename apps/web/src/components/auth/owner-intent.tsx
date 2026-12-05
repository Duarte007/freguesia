"use client";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { OWNER_INTENT_COOKIE } from "@/lib/owner-intent";

/**
 * Remembers that the person came from "Create a store account", so the welcome step preselects
 * "I run a store". A cookie survives every sign-up step (email code, Google/Apple) without touching
 * Clerk's props. It only preselects an option: the person still chooses.
 */
export function OwnerIntent() {
  const owner = useSearchParams().get("as") === "owner";
  useEffect(() => {
    if (owner) document.cookie = `${OWNER_INTENT_COOKIE}=1; path=/; max-age=3600; samesite=lax`;
  }, [owner]);
  return null;
}
