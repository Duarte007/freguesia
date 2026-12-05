"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ComponentProps } from "react";

/**
 * File picker with copy in the app language whatever the browser language is. The native input stays in the
 * DOM (visually hidden) so the enclosing <label> opens it and `required` validation still works.
 */
export function FileInput({ placeholder, ...props }: Omit<ComponentProps<"input">, "type"> & { placeholder?: string }) {
  const t = useTranslations("ui");
  const ref = useRef<HTMLInputElement>(null);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const clear = () => setName(null);
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);

  return (
    <span className="relative flex h-11 w-full cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-surface px-3 text-sm transition hover:border-brand has-[:focus-visible]:border-brand has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/20">
      <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
      </svg>
      <span className={`truncate ${name ? "font-medium" : "text-muted"}`}>{name ?? placeholder ?? t("choosePhotoOrPdf")}</span>
      {name ? <span className="ml-auto shrink-0 text-xs text-brand">{t("change")}</span> : null}
      <input
        ref={ref}
        type="file"
        {...props}
        onChange={(e) => {
          setName(e.currentTarget.files?.[0]?.name ?? null);
          props.onChange?.(e);
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </span>
  );
}
