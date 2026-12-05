import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { LocalePicker } from "@/components/locale-picker";
import { Card, PageHeader } from "@/components/ui/card";
import { MyStoreLink } from "@/components/customer/my-store-link";
import { requireArea } from "@/server/auth";
import { vapidPublicKey } from "@/server/container";
import { ProfileForm } from "@/components/profile/profile-form";
import { phoneBr } from "@/lib/format";
import { EmailToggle } from "./email-toggle";
import { PushToggle } from "./push-toggle";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("account"))("metaTitle") };
}

async function Settings() {
  const ctx = await requireArea("customer");
  const [emailEnabled, devices, t] = await Promise.all([
    ctx.notifications.emailEnabled(),
    ctx.notifications.countPushDevices(),
    getTranslations("account"),
  ]);
  return (
    <>
      <section className="grid gap-2" aria-labelledby="profile">
        <h2 id="profile" className="text-sm font-medium text-muted">
          {t("profile")}
        </h2>
        <Card className="grid gap-3">
          {ctx.user.email ? <p className="text-sm text-muted">{ctx.user.email}</p> : null}
          <ProfileForm name={ctx.user.name} phone={phoneBr(ctx.user.phoneE164)} />
        </Card>
      </section>
      {ctx.user.platformRole === "customer" ? (
        // creating stores is for store accounts; a customer who starts selling asks support to switch
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm">
          <strong className="font-medium">{t("sellTitle")}</strong> {t("sellHint")}
        </p>
      ) : null}
      <section className="grid gap-2" aria-labelledby="notices">
        <h2 id="notices" className="text-sm font-medium text-muted">
          {t("notices")}
        </h2>
        <Card className="grid gap-4">
          <PushToggle vapidKey={vapidPublicKey()} />
          <hr className="border-border" />
          <EmailToggle enabled={emailEnabled} />
        </Card>
        <p className="px-1 text-xs text-muted">
          {t("devices", { count: devices })}
        </p>
      </section>
      <section className="grid gap-2" aria-labelledby="language">
        <h2 id="language" className="text-sm font-medium text-muted">
          {t("language")}
        </h2>
        <Card className="grid gap-2">
          <LocalePicker />
          <p className="text-xs text-muted">{t("languageHint")}</p>
        </Card>
      </section>
    </>
  );
}

export default async function AccountPage() {
  const t = await getTranslations("account");
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        action={
          <Suspense fallback={null}>
            <MyStoreLink />
          </Suspense>
        }
      />
      <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Settings />
      </Suspense>
    </main>
  );
}
