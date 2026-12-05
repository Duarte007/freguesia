"use client";
import { startTransition, useActionState, type FormEvent } from "react";
import { useFlash } from "@/components/ui/flash";
import type { ActionState } from "./action-result";

/**
 * Like useActionState, but submits through onSubmit instead of the form `action` prop.
 * React 19 resets a form after a function `action` finishes: inputs go back to their initial
 * defaultValue and a <select> can show a stale option, so a second save would write old values.
 * Submitting this way keeps whatever the user typed (also when the action returns an error).
 * With `{ flash: true }` inside a FlashProvider, the success message shows at the top of the page.
 * Pass both `action` and `onSubmit` to the form: before hydration the browser still posts to the
 * Server Action (progressive enhancement); after it, onSubmit takes over and React skips the reset.
 */
export function useFormAction(
  action: (state: ActionState, form: FormData) => Promise<ActionState>,
  options: { flash?: boolean } = {},
) {
  const flash = useFlash();
  const useFlashNotice = options.flash === true && flash !== null;
  const [state, dispatch, pending] = useActionState(async (prev: ActionState, form: FormData) => {
    const result = await action(prev, form);
    // With `flash`, the success message goes to the page's notice (which outlives this form) instead of inline
    if (useFlashNotice && result?.ok && result.message) {
      flash(result.message);
      return { ok: true };
    }
    return result;
  }, undefined);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    // include the clicked button's name/value, like a native submit (set by hand: older Safari ignores FormData's submitter)
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    if (submitter instanceof HTMLButtonElement && submitter.name) form.set(submitter.name, submitter.value);
    startTransition(() => dispatch(form));
  };
  return { state, action: dispatch, onSubmit, pending };
}
