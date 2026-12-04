"use client";
import { startTransition, useActionState, type FormEvent } from "react";
import type { ActionState } from "./action-result";

/**
 * Like useActionState, but submits through onSubmit instead of the form `action` prop.
 * React 19 resets a form after a function `action` finishes: inputs go back to their initial
 * defaultValue and a <select> can show a stale option, so a second save would write old values.
 * Submitting this way keeps whatever the user typed (also when the action returns an error).
 */
export function useFormAction(action: (state: ActionState, form: FormData) => Promise<ActionState>) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    startTransition(() => dispatch(form));
  };
  return { state, onSubmit, pending };
}
