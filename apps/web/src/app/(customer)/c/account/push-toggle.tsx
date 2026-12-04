"use client";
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
          return setMessage({ ok: "Avisos desligados neste aparelho." });
        }
        if (!vapidKey) return;
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          if (permission === "denied") setSupport("denied");
          return setMessage({ error: "Sem permissão para avisos. Libere nas configurações do navegador." });
        }
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(vapidKey) }));
        const res = await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
        if (res?.error) return setMessage({ error: res.error });
        if (userId) localStorage.setItem(PUSH_USER_KEY, userId);
        setOn(true);
        setMessage({ ok: "Pronto! Você vai receber os avisos neste aparelho." });
      } catch {
        setMessage({ error: "Não foi possível mudar os avisos neste aparelho. Tente de novo." });
      }
    });
  }

  const hint =
    !vapidKey
      ? "Os avisos no celular ainda não foram ativados no Freguesia."
      : support === "ios-install"
        ? "No iPhone, toque em Compartilhar e depois em “Adicionar à Tela de Início”. Abra o Freguesia por lá para ligar os avisos."
        : support === "unsupported"
          ? "Este navegador não recebe avisos. Tente pelo Chrome, Edge, Firefox ou Safari atualizado."
          : support === "denied"
            ? "Os avisos estão bloqueados para o Freguesia. Libere nas configurações do navegador e volte aqui."
            : null;

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-medium">Avisos neste aparelho</p>
          <p className="text-sm text-muted">Pedido aceito ou recusado, fatura nova e pagamento confirmado.</p>
        </div>
        <Switch
          checked={on}
          onChange={toggle}
          label="Avisos neste aparelho"
          disabled={pending || support !== "ok" || !vapidKey}
        />
      </div>
      {hint ? <p className="rounded-xl bg-foreground/5 px-3 py-2 text-sm text-muted">{hint}</p> : null}
      {message?.error ? <p role="alert" className="text-sm text-danger">{message.error}</p> : null}
      {message?.ok ? <p role="status" className="text-sm text-success">{message.ok}</p> : null}
    </div>
  );
}
