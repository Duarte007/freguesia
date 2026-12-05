"use client";
import type { PlatformRole } from "@freguesia/core";
import { ROLE_LABEL } from "@/components/admin/audit-list";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { changeRoleAction } from "../../actions";

export function RoleForm({ userId, role }: { userId: string; role: PlatformRole }) {
  const { state, action, onSubmit, pending } = useFormAction(changeRoleAction.bind(null, userId));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-3">
      <Field label="Papel">
        <Select name="role" defaultValue={role}>
          {(["customer", "store_owner", "super_admin"] as const).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Motivo (opcional)" hint="Fica no histórico do admin.">
        <Input name="reason" maxLength={500} placeholder="Ex.: pediu para vender pelo app" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Salvar papel</SubmitButton>
    </form>
  );
}
