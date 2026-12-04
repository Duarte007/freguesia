import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations";
import { Geist } from "next/font/google";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { ServiceWorker } from "@/components/pwa/service-worker";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Freguesia", template: "%s · Freguesia" },
  description: "Vendas, pedidos e faturas mensais para pequenos negócios.",
  applicationName: "Freguesia",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${geist.variable} antialiased`}>
        <ClerkProvider localization={ptBR}>
          <ImpersonationBanner />
          {children}
          <ServiceWorker />
        </ClerkProvider>
      </body>
    </html>
  );
}
