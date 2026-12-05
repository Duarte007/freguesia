"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** The current query string ("?q=x"), read on the client without a Suspense boundary ("" on the server). */
export function useSearch(): string {
  return useSyncExternalStore(noop, () => window.location.search, () => "");
}
