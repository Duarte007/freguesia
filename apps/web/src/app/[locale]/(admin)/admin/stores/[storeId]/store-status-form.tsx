"use client";
import { useTranslations } from "next-intl";
import { Field, FormMessage, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { setStoreStatusAction } from "../../actions";

export function StoreStatusForm({ storeId, suspended }: { storeId: string; suspended: boolean }) {
  const t = useTranslations("admin");
  const { state, action, onSubmit, pending } = useFormAction(setStoreStatusAction.bind(null, storeId));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-3">
      <input type="hidden" name="status" value={suspended ? "active" : "suspended"} />
      {suspended ? null : (
        <Field label={t("suspendReason")} hint={t("suspendReasonHint")}>
          <Textarea name="reason" rows={2} maxLength={500} required placeholder={t("suspendReasonPlaceholder")} />
        </Field>
      )}
      <FormMessage state={state} />
      <SubmitButton pending={pending} variant={suspended ? "primary" : "danger"} pendingText={suspended ? t("reactivating") : t("suspending")}>
        {suspended ? t("reactivate") : t("suspend")}
      </SubmitButton>
    </form>
  );
}
