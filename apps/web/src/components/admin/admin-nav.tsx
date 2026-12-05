"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/stores", label: "Lojas" },
  { href: "/admin/users", label: "Usuários" },
  { href: "/admin/audit", label: "Histórico" },
];

/** Top tabs of the super admin console (scrolls sideways on small screens). */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="scroll-row -mx-4 overflow-x-auto px-4">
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
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
