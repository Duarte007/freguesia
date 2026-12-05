import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/card";
import { MyStoreLink } from "@/components/customer/my-store-link";
import { requireArea } from "@/server/auth";
import { vapidPublicKey } from "@/server/container";
import { ProfileForm } from "@/components/profile/profile-form";
import { phoneBr } from "@/lib/format";
import { EmailToggle } from "./email-toggle";
import { PushToggle } from "./push-toggle";

export const metadata = { title: "Conta e avisos" };

async function Settings() {
  const ctx = await requireArea("customer");
  const [emailEnabled, devices] = await Promise.all([ctx.notifications.emailEnabled(), ctx.notifications.countPushDevices()]);
  return (
    <>
      <section className="grid gap-2" aria-labelledby="profile">
        <h2 id="profile" className="text-sm font-medium text-muted">
          Seus dados
        </h2>
        <Card className="grid gap-3">
          {ctx.user.email ? <p className="text-sm text-muted">{ctx.user.email}</p> : null}
          <ProfileForm name={ctx.user.name} phone={phoneBr(ctx.user.phoneE164)} />
        </Card>
      </section>
      <section className="grid gap-2" aria-labelledby="notices">
        <h2 id="notices" className="text-sm font-medium text-muted">
          Avisos
        </h2>
        <Card className="grid gap-4">
          <PushToggle vapidKey={vapidPublicKey()} />
          <hr className="border-border" />
          <EmailToggle enabled={emailEnabled} />
        </Card>
        <p className="px-1 text-xs text-muted">
          {devices === 0 ? "Nenhum aparelho com avisos ligados." : devices === 1 ? "1 aparelho com avisos ligados." : `${devices} aparelhos com avisos ligados.`}
        </p>
      </section>
    </>
  );
}

export default function AccountPage() {
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <PageHeader
        title="Conta"
        subtitle="Seus dados e como você quer ser avisado"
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
