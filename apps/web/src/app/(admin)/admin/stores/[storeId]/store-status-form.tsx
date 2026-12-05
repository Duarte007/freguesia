"use client";
import { Field, FormMessage, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/lib/use-form-action";
import { setStoreStatusAction } from "../../actions";

export function StoreStatusForm({ storeId, suspended }: { storeId: string; suspended: boolean }) {
  const { state, action, onSubmit, pending } = useFormAction(setStoreStatusAction.bind(null, storeId));
  return (
    <form action={action} onSubmit={onSubmit} className="grid gap-3">
      <input type="hidden" name="status" value={suspended ? "active" : "suspended"} />
      {suspended ? null : (
        <Field label="Motivo da suspensão" hint="A dona da loja vê este texto no app.">
          <Textarea name="reason" rows={2} maxLength={500} required placeholder="Ex.: denúncia de cobrança indevida, em análise" />
        </Field>
      )}
      <FormMessage state={state} />
      <SubmitButton pending={pending} variant={suspended ? "primary" : "danger"} pendingText={suspended ? "Reativando…" : "Suspendendo…"}>
        {suspended ? "Reativar loja" : "Suspender loja"}
      </SubmitButton>
    </form>
  );
}
