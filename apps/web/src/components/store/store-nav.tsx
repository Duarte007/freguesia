"use client";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";

const items = [
  { href: "", label: "home", icon: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/customers", label: "customers", icon: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.75" },
  { href: "/sell", label: "sell", icon: "M12 5v14M5 12h14", primary: true },
  { href: "/invoices", label: "invoices", icon: "M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h5" },
  { href: "/more", label: "more", icon: "M5 12h.01M12 12h.01M19 12h.01", also: ["/sales", "/menu", "/cash", "/settings", "/orders"] },
];

export function StoreNav() {
  const { storeId } = useParams<{ storeId: string }>();
  const t = useTranslations("nav");
  const pathname = usePathname();
  const base = `/s/${storeId}`;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {items.map((it) => {
          const href = base + it.href;
          const active =
            it.href === "" ? pathname === base : [it.href, ...(it.also ?? [])].some((h) => pathname.startsWith(base + h));
          return (
            <li key={it.label}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2 text-[11px] font-medium ${active ? "text-brand" : "text-muted"}`}
              >
                <span
                  className={`grid size-9 place-items-center rounded-full ${it.primary ? "bg-brand text-brand-foreground shadow" : ""}`}
                >
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={it.icon} />
                  </svg>
                </span>
                {t(it.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
