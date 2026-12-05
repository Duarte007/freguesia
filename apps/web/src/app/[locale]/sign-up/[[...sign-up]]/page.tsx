import { SignUp } from "@clerk/nextjs";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { routing } from "@/i18n/routing";
import { metaTitle } from "@/lib/meta";

export const generateMetadata = metaTitle("auth", "signUpTitle");

async function Form({ searchParams }: { searchParams: PageProps<"/[locale]/sign-up/[[...sign-up]]">["searchParams"] }) {
  const [locale, { as }] = await Promise.all([getLocale(), searchParams]);
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  // New accounts (email, Google or Apple) go through the welcome step to confirm name and phone and
  // to pick the account type; "Create a store account" on the home screen preselects "store owner".
  // The choice also rides on the sign-up itself (unsafeMetadata), because Clerk's later steps
  // (email code, Google/Apple callback) render this page again without the query string.
  const owner = as === "owner";
  return (
    <SignUp
      fallbackRedirectUrl={owner ? `${prefix}/welcome?as=owner` : `${prefix}/welcome`}
      unsafeMetadata={owner ? { accountType: "store_owner" } : undefined}
    />
  );
}

export default function Page({ searchParams }: PageProps<"/[locale]/sign-up/[[...sign-up]]">) {
  return (
    <Suspense fallback={<div className="h-96 w-full max-w-sm animate-pulse rounded-2xl bg-foreground/10" />}>
      <AuthShell>
        <Form searchParams={searchParams} />
      </AuthShell>
    </Suspense>
  );
}
