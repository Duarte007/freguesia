import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Suspense } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { appContext } from "@/server/container";

async function AdminLink() {
  const ctx = await appContext();
  if (ctx?.user.platformRole !== "super_admin") return null;
  const t = await getTranslations("home");
  return (
    <Link href="/admin" className="flex h-12 items-center justify-center rounded-xl border border-foreground/20 font-medium">
      {t("adminPanel")}
    </Link>
  );
}

export default async function Home() {
  const t = await getTranslations("home");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-between px-4 py-8">
      <header className="flex items-center justify-between">
        <span className="text-xl font-semibold tracking-tight">Freguesia</span>
        <div className="flex items-center gap-1">
          <LocaleSwitcher />
          <Suspense fallback={<span className="size-7" />}>
            <Show when="signed-in">
              <UserButton />
            </Show>
          </Suspense>
        </div>
      </header>

      <section className="space-y-4">
        <h1 className="text-3xl font-semibold leading-tight">{t("headline")}</h1>
        <p className="text-foreground/70">
          {t("subtitle")}
        </p>
      </section>

      <Suspense fallback={<div className="h-12 animate-pulse rounded-xl bg-foreground/10" />}>
      <nav className="grid gap-3">
        <Link href="/explore" className="flex h-12 items-center justify-center rounded-xl border border-foreground/20 font-medium">
          {t("explore")}
        </Link>
        <Show when="signed-out">
          <SignInButton mode="modal">
            <button type="button" className="h-12 rounded-xl bg-foreground font-medium text-background">
              {t("signIn")}
            </button>
          </SignInButton>
        </Show>
        <Show when="signed-in">
          <Link href="/c" className="flex h-12 items-center justify-center rounded-xl bg-foreground font-medium text-background">
            {t("myPurchases")}
          </Link>
          <Link href="/s" className="flex h-12 items-center justify-center rounded-xl border border-foreground/20 font-medium">
            {t("myStore")}
          </Link>
          <AdminLink />
        </Show>
      </nav>
      </Suspense>
    </main>
  );
}
