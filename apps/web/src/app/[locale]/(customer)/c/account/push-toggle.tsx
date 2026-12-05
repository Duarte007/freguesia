"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { Switch } from "@/components/ui/switch";
import { PUSH_USER_KEY } from "@/lib/push-device";
import { removePushSubscriptionAction, savePushSubscriptionAction } from "./actions";

type Support = "checking" | "ok" | "unsupported" | "ios-install" | "denied";

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

function detectSupport(): Support {
  // iPadOS Safari reports a Mac user agent; touch support gives it away
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  // iPhone only allows push for apps added to the home screen
  if (ios && !standalone) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}

/** Turns push notifications on or off for this device. */
export function PushToggle({ vapidKey }: { vapidKey: string | null }) {
  const t = useTranslations("account");
  const [support, setSupport] = useState<Support>("checking");
  const [on, setOn] = useState(false);
  const [message, setMessage] = useState<{ error?: string; ok?: string } | null>(null);
  const [pending, start] = useTransition();
  const { userId } = useAuth();

  useEffect(() => {
    let alive = true;
    Promise.resolve(detectSupport())
      .then(async (s) => {
        const sub = s === "ok" ? await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription() : null;
        if (alive) {
          setSupport(s);
          setOn(Boolean(sub));
        }
      })
      .catch(() => alive && setSupport("unsupported"));
    return () => {
      alive = false;
    };
  }, []);

  function toggle(next: boolean) {
    setMessage(null);
    start(async () => {
      try {
        const reg = await registration();
        if (!next) {
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            await sub.unsubscribe();
            localStorage.removeItem(PUSH_USER_KEY);
            const res = await removePushSubscriptionAction(sub.endpoint);
            if (res?.error) return setMessage({ error: res.error });
          }
          setOn(false);
          return setMessage({ ok: t("pushOff") });
        }
        if (!vapidKey) return;
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          if (permission === "denied") setSupport("denied");
          return setMessage({ error: t("pushNoPermission") });
        }
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(vapidKey) }));
        const res = await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
        if (res?.error) return setMessage({ error: res.error });
        if (userId) localStorage.setItem(PUSH_USER_KEY, userId);
        setOn(true);
        setMessage({ ok: t("pushOn") });
      } catch {
        setMessage({ error: t("pushFailed") });
      }
    });
  }

  const hint =
    !vapidKey
      ? t("pushNotConfigured")
      : support === "ios-install"
        ? t("pushIos")
        : support === "unsupported"
          ? t("pushUnsupported")
          : support === "denied"
            ? t("pushDenied")
            : null;

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-medium">{t("push")}</p>
          <p className="text-sm text-muted">{t("pushHint")}</p>
        </div>
        <Switch
          checked={on}
          onChange={toggle}
          label={t("push")}
          disabled={pending || support !== "ok" || !vapidKey}
        />
      </div>
      {hint ? <p className="rounded-xl bg-foreground/5 px-3 py-2 text-sm text-muted">{hint}</p> : null}
      {message?.error ? <p role="alert" className="text-sm text-danger">{message.error}</p> : null}
      {message?.ok ? <p role="status" className="text-sm text-success">{message.ok}</p> : null}
    </div>
  );
}
