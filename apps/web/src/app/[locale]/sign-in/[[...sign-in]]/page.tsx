import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { metaTitle } from "@/lib/meta";

export const generateMetadata = metaTitle("auth", "signInTitle");

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 w-full max-w-sm animate-pulse rounded-2xl bg-foreground/10" />}>
      <AuthShell>
        <SignIn />
      </AuthShell>
    </Suspense>
  );
}
