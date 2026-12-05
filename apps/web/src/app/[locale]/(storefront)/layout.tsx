import { Suspense } from "react";
import { CustomerNav } from "@/components/customer/customer-nav";

export default function StorefrontLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-24">
      {children}
      <Suspense fallback={null}>
        <CustomerNav />
      </Suspense>
    </div>
  );
}
