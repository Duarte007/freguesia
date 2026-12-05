"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { inputClass } from "./field";

/** "2026-12-05" -> "05/12/2026". */
export function isoToBr(iso: string | undefined | null): string {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** "05/12/2026" -> "2026-12-05"; null when incomplete or not a real day. */
export function brToIso(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const [, d, mo, y] = m;
  const day = Number(d);
  const month = Number(mo);
  const year = Number(y);
  if (month < 1 || month > 12 || day < 1 || year < 1900) return null;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
  return day <= days ? `${y}-${mo}-${d}` : null;
}

/** Keeps digits and inserts the slashes: "0512" -> "05/12". A pasted ISO date is converted. */
export function maskBr(text: string): string {
  const iso = /^\s*(\d{4})-(\d{2})-(\d{2})\s*$/.exec(text);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const digits = text.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join("/");
}

/**
 * Date field that always shows dd/mm/aaaa, whatever the browser language (a native date input
 * follows the browser locale and shows mm/dd/yyyy on an English system). The form receives
 * `name` as YYYY-MM-DD, like a native date input; the calendar button opens the native picker.
 */
export function DateInput({
  name,
  defaultValue,
  min,
  max,
  required,
}: {
  name: string;
  defaultValue?: string;
  min?: string;
  max?: string;
  required?: boolean;
}) {
  const t = useTranslations("ui");
  const text = useRef<HTMLInputElement>(null);
  const value = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const validate = (shown: string) => {
    const iso = brToIso(shown);
    if (value.current) value.current.value = iso ?? "";
    let error = "";
    if (shown && !iso) error = t("dateInvalid");
    else if (iso && min && iso < min) error = t("dateMin", { date: isoToBr(min) });
    else if (iso && max && iso > max) error = t("dateMax", { date: isoToBr(max) });
    text.current?.setCustomValidity(error);
  };

  // a form reset puts the visible text back to its default: the hidden value follows
  useEffect(() => {
    const form = text.current?.form;
    if (!form) return;
    const onReset = () => setTimeout(() => validate(text.current?.value ?? ""), 0);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max]);

  return (
    <div className="relative">
      <input
        ref={text}
        className={`${inputClass} pr-11`}
        defaultValue={isoToBr(defaultValue)}
        inputMode="numeric"
        autoComplete="off"
        placeholder={t("datePlaceholder")}
        maxLength={10}
        required={required}
        onChange={(e) => {
          const el = e.currentTarget;
          const masked = maskBr(el.value);
          if (masked !== el.value) {
            // keep the caret after the same number of digits when editing in the middle
            const caret = el.selectionStart ?? el.value.length;
            const digitsBefore = el.value.slice(0, caret).replace(/\D/g, "").length;
            el.value = masked;
            let pos = 0;
            for (let seen = 0; pos < masked.length && seen < digitsBefore; pos++) if (/\d/.test(masked[pos]!)) seen++;
            el.setSelectionRange(pos, pos);
          }
          validate(masked);
        }}
      />
      <input ref={value} type="hidden" name={name} defaultValue={defaultValue ?? ""} />
      <button
        type="button"
        aria-label={t("openCalendar")}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-foreground"
        onClick={(e) => {
          e.preventDefault();
          const p = picker.current;
          if (!p) return;
          p.value = value.current?.value ?? "";
          try {
            p.showPicker();
          } catch {
            p.focus();
          }
        }}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
        </svg>
      </button>
      <input
        ref={picker}
        type="date"
        tabIndex={-1}
        aria-hidden
        min={min}
        max={max}
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
        onChange={(e) => {
          if (!text.current) return;
          text.current.value = isoToBr(e.currentTarget.value);
          validate(text.current.value);
        }}
      />
    </div>
  );
}
