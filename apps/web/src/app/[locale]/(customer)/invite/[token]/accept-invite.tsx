"use client";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { LinkButton } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { acceptInviteAction } from "./actions";

export function AcceptInvite({ token, alreadyLinked }: { token: string; alreadyLinked: boolean }) {
  const t = useTranslations("invite");
  const [state, action] = useActionState(acceptInviteAction.bind(null, token), undefined);
  if (alreadyLinked) return <LinkButton href="/c">{t("seePurchases")}</LinkButton>;
  return (
    <form action={action} className="grid gap-3">
      <FormMessage state={state} />
      <SubmitButton size="lg">{t("accept")}</SubmitButton>
    </form>
  );
}
