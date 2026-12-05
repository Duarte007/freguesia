import { Link } from "@/i18n/navigation";

/** The "← Parent" link at the top of a sub-page; every nested screen uses it so back navigation looks the same. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-1 inline-flex w-fit items-center gap-1 rounded-lg px-1 py-1 text-sm text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M15 18l-6-6 6-6" />
      </svg>
      {children}
    </Link>
  );
}
