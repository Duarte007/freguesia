"use client";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

const items = [
  { href: "", label: "Início", icon: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/sales", label: "Vendas", icon: "M4 5h16M4 12h16M4 19h10" },
  { href: "/sell", label: "Vender", icon: "M12 5v14M5 12h14", primary: true },
  { href: "/customers", label: "Clientes", icon: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.75" },
  { href: "/menu", label: "Cardápio", icon: "M4 6h16M4 10h16M4 14h10M4 18h7" },
];

export function StoreNav() {
  const { storeId } = useParams<{ storeId: string }>();
  const pathname = usePathname();
  const base = `/s/${storeId}`;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-2xl grid-cols-5">
        {items.map((it) => {
          const href = base + it.href;
          const active = it.href === "" ? pathname === base : pathname.startsWith(href);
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
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
