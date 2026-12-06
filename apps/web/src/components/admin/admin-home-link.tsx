"use client";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BrandMark } from "@/components/brand/brand-mark";

/** Header of the super admin console: the app icon goes back to the home screen, the title to the overview. */
export function AdminHomeLink() {
  const tr = useTranslations("nav");
  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/"
        aria-label={tr("backToApp")}
        title={tr("backToApp")}
        className="shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-brand"
      >
        <BrandMark className="size-7" />
      </Link>
      <Link href="/admin" className="text-sm font-semibold text-muted">
        {/* the icon already says Freguesia; the name only fits next to it on wider screens */}
        <span className="hidden sm:inline">Freguesia · </span>
        <span className="text-brand">Super admin</span>
      </Link>
    </div>
  );
}

/** Visible text link back to the app's home screen, for people who don't tap the icon. */
export function AdminBackToApp() {
  const tr = useTranslations("nav");
  return (
    <Link href="/" className="whitespace-nowrap rounded-lg px-2 py-1 text-sm font-medium text-muted hover:text-foreground">
      ← {tr("backToApp")}
    </Link>
  );
}
