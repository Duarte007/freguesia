import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileForm } from "@/components/profile/profile-form";
import { Card } from "@/components/ui/card";
import { phoneBr } from "@/lib/format";
import { safeNext } from "@/lib/safe-next";
import { appContext } from "@/server/container";

export const metadata = { title: "Seus dados" };

async function Step({ searchParams }: PageProps<"/welcome">) {
  const { next } = await searchParams;
  const target = safeNext(next);
  const ctx = await appContext();
  if (!ctx) redirect("/sign-in");
  if (ctx.profileComplete || ctx.impersonatorId) redirect(target);
  // the email-based placeholder is not a name: leave the field empty
  const placeholder = ctx.user.email ? ctx.user.email.split("@")[0] : null;
  const name = ctx.user.name === placeholder || ctx.user.name === "Sem nome" ? "" : ctx.user.name;
  return (
    <Card className="grid gap-4">
      <ProfileForm name={name} phone={phoneBr(ctx.user.phoneE164)} next={target} submitLabel="Continuar" />
    </Card>
  );
}

export default function WelcomePage(props: PageProps<"/welcome">) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 px-4 py-8">
      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Falta pouco!</h1>
        <p className="text-sm text-muted">Confirme seu nome e telefone para continuar.</p>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Step {...props} />
      </Suspense>
    </main>
  );
}
