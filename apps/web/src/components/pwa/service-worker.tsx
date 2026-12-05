"use client";
import { useAuth } from "@clerk/nextjs";
import { useEffect } from "react";
import { savePushSubscriptionAction } from "@/app/[locale]/(customer)/c/account/actions";
import { PUSH_USER_KEY } from "@/lib/push-device";

/**
 * Registers the service worker (production only, so dev reloads are not cached) and keeps this
 * device's push subscription with whoever is signed in: on a shared phone, signing out stops the
 * notices and the next person to sign in takes the subscription over.
 */
export function ServiceWorker() {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isLoaded || !("serviceWorker" in navigator)) return;
    (async () => {
      const sub = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
      if (!sub) return;
      if (!userId) {
        localStorage.removeItem(PUSH_USER_KEY);
        await sub.unsubscribe(); // the server drops the row on the next push (410)
        return;
      }
      if (localStorage.getItem(PUSH_USER_KEY) === userId) return;
      const res = await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
      if (res?.ok) localStorage.setItem(PUSH_USER_KEY, userId);
    })().catch(() => {});
  }, [isLoaded, userId]);

  return null;
}
