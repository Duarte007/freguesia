"use client";
import type { PlatformRole } from "@freguesia/core";
import { useTranslations } from "next-intl";
import { useLabels } from "@/lib/labels-client";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { changeRoleAction } from "../../actions";

export function RoleForm({ userId, role }: { userId: string; role: PlatformRole }) {
  const t = useTranslations("admin");
  const { ROLE: ROLE_LABEL } = useLabels();
  const { state, action, onSubmit, pending } = useFormAction(changeRoleAction.bind(null, userId));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-3">
      <Field label={t("role")}>
        <Select name="role" defaultValue={role}>
          {(["customer", "store_owner", "super_admin"] as const).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("roleReason")} hint={t("roleReasonHint")}>
        <Input name="reason" maxLength={500} placeholder={t("roleReasonPlaceholder")} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending}>{t("saveRole")}</SubmitButton>
    </form>
  );
}
