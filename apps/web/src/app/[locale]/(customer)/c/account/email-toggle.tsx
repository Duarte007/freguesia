"use client";
import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { setEmailNotificationsAction } from "./actions";

export function EmailToggle({ enabled }: { enabled: boolean }) {
  const t = useTranslations("account");
  const [value, setValue] = useOptimistic(enabled);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-medium">{t("emails")}</p>
          <p className="text-sm text-muted">{t("emailsHint")}</p>
        </div>
        <Switch
          checked={value}
          disabled={pending}
          label={t("emails")}
          onChange={(next) =>
            start(async () => {
              setError(null);
              setValue(next);
              const res = await setEmailNotificationsAction(next);
              if (res?.error) setError(res.error);
            })
          }
        />
      </div>
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
