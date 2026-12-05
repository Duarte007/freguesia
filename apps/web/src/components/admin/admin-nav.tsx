"use client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const tabs = [
  { href: "/admin", label: "adminOverview" },
  { href: "/admin/stores", label: "adminStores" },
  { href: "/admin/users", label: "adminUsers" },
  { href: "/admin/audit", label: "adminAudit" },
];

/** Top tabs of the super admin console (scrolls sideways on small screens). */
export function AdminNav() {
  const tr = useTranslations("nav");
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-1 border-b border-border">
        {tabs.map((t) => {
          const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${active ? "border-brand text-brand" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tr(t.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
