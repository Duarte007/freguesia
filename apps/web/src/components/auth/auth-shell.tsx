import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "@/components/locale-switcher";

/** Frame of the sign-in and sign-up pages: brand, language switch and the legal links under the Clerk form. */
export async function AuthShell({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("auth");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4">
      <div className="flex w-full max-w-sm items-center justify-between">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Freguesia
        </Link>
        <LocaleSwitcher />
      </div>
      {children}
      <p className="max-w-sm text-center text-xs text-muted">
        {t.rich("legal", {
          terms: (chunks) => (
            <Link href="/terms" className="underline">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link href="/privacy" className="underline">
              {chunks}
            </Link>
          ),
        })}
      </p>
    </main>
  );
}
