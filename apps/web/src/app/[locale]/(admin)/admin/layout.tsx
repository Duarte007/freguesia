import { UserButton } from "@clerk/nextjs";
import { Link } from "@/i18n/navigation";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin/admin-nav";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-2xl gap-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <Link href="/admin" className="text-sm font-semibold text-muted">
          Freguesia · <span className="text-brand">Super admin</span>
        </Link>
        <Suspense fallback={<span className="size-7" />}>
          <UserButton />
        </Suspense>
      </header>
      <Suspense fallback={<div className="h-10" />}>
        <AdminNav />
      </Suspense>
      <main className="grid gap-5">{children}</main>
    </div>
  );
}
