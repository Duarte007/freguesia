"use client";
import { useClerk } from "@clerk/nextjs";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { impersonateAction } from "../../actions";

export function ImpersonateButton({ userId, name }: { userId: string; name: string }) {
  const t = useTranslations("admin");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { signOut } = useClerk();
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await impersonateAction(userId);
            if (res?.error) return setError(res.error);
            if (!res?.signInUrl) return;
            // a full page load (not the client router) so Clerk starts fresh with the ticket
            // signOut can stay pending while the app re-renders signed out: don't wait for it forever
            await Promise.race([signOut().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
            window.location.assign(res.signInUrl);
          })
        }
      >
        {pending ? t("opening") : t("viewAs", { name: name.split(" ")[0] ?? name })}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
