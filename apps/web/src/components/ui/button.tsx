import NextLink from "next/link";
import { Link } from "@/i18n/navigation";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-brand-foreground shadow-sm hover:brightness-110",
  secondary: "border border-border bg-surface hover:bg-brand-soft",
  ghost: "hover:bg-brand-soft",
  danger: "border border-danger/30 text-danger hover:bg-danger-soft",
};
const sizes = { md: "h-11 px-4 text-sm", lg: "h-12 px-5 text-base", sm: "h-9 px-3 text-sm" };

export function buttonClass(variant: Variant = "primary", size: keyof typeof sizes = "md", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<typeof NextLink> & { variant?: Variant; size?: keyof typeof sizes }) {
  const cls = buttonClass(variant, size, className);
  // app paths keep the current language; external links and "?query" links go as they are
  if (typeof props.href === "string" && props.href.startsWith("/")) {
    const { href, locale: _locale, ...rest } = props;
    void _locale; // next/link's locale prop has no meaning here
    return <Link className={cls} {...rest} href={href} />;
  }
  return <NextLink className={cls} {...props} />;
}
