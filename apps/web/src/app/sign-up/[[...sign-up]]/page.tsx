import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function Page() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Suspense fallback={<div className="h-96 w-full max-w-sm animate-pulse rounded-2xl bg-foreground/10" />}>
        <SignUp fallbackRedirectUrl="/welcome" />
      </Suspense>
    </main>
  );
}
