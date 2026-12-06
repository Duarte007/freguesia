import { UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin/admin-nav";
import { AdminBackToApp, AdminHomeLink } from "@/components/admin/admin-home-link";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <AdminHomeLink />
        <div className="flex items-center gap-1">
          <AdminBackToApp />
          <Suspense fallback={<span className="size-7" />}>
            <UserButton />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<div className="h-10" />}>
        <AdminNav />
      </Suspense>
      <main className="grid grid-cols-1 gap-5">{children}</main>
    </div>
  );
}
