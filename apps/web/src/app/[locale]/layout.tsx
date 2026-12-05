import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { enUS, ptBR } from "@clerk/localizations";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Geist } from "next/font/google";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { ServiceWorker } from "@/components/pwa/service-worker";
import { LOCALE_TAG, routing } from "@/i18n/routing";
import "../globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return {
    title: { default: "Freguesia", template: "%s · Freguesia" },
    description: t("description"),
    applicationName: "Freguesia",
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

/** Provider logos are served from our own origin so they show even where img.clerk.com is blocked. */
const clerkAppearance = {
  elements: {
    providerIcon__google: { backgroundImage: "url(/brand/google.svg)", width: "18px", height: "18px" },
    providerIcon__apple: {
      maskImage: "url(/brand/apple.svg)",
      WebkitMaskImage: "url(/brand/apple.svg)",
      width: "18px",
      height: "18px",
    },
  },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  return (
    <html lang={LOCALE_TAG[locale]}>
      <body className={`${geist.variable} antialiased`}>
        <NextIntlClientProvider>
          <ClerkProvider
            localization={locale === "en" ? enUS : ptBR}
            signInUrl={`${prefix}/sign-in`}
            signUpUrl={`${prefix}/sign-up`}
            appearance={clerkAppearance}
          >
            <ImpersonationBanner />
            {children}
            <ServiceWorker />
          </ClerkProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
