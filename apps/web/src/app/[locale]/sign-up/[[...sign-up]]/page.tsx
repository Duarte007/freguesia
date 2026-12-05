import { SignUp } from "@clerk/nextjs";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { OwnerIntent } from "@/components/auth/owner-intent";
import { routing } from "@/i18n/routing";
import { metaTitle } from "@/lib/meta";

export const generateMetadata = metaTitle("auth", "signUpTitle");

async function Form() {
  const locale = await getLocale();
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  // New accounts (email, Google or Apple) go through the welcome step to confirm name and phone and
  // to pick the account type. Keep these props the same on every step of Clerk's flow (form, email
  // code, OAuth callback): props that change between steps left the sign-up spinning on iPhone.
  return <SignUp fallbackRedirectUrl={`${prefix}/welcome`} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 w-full max-w-sm animate-pulse rounded-2xl bg-foreground/10" />}>
      <AuthShell>
        <Form />
      </AuthShell>
      {/* "Create a store account" (?as=owner): remembered in a cookie that /welcome reads */}
      <OwnerIntent />
    </Suspense>
  );
}
