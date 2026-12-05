import { getLocale, getTranslations } from "next-intl/server";
import { BackLink } from "@/components/ui/back-link";
import { legalDoc } from "@/content/legal/legal";
import { supportEmail } from "@/server/env";

/** Terms of use or privacy policy in the user's language. */
export async function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("legal")]);
  const doc = legalDoc(kind, locale);
  const email = supportEmail();
  return (
    <main className="mx-auto grid max-w-2xl gap-6 px-4 py-6">
      <BackLink href="/">Freguesia</BackLink>
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{doc.title}</h1>
        <p className="text-sm text-muted">{t("updated", { date: doc.updated })}</p>
      </header>
      <p>{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.heading} className="grid gap-2">
          <h2 className="font-semibold">{s.heading}</h2>
          {s.paragraphs.map((p) => (
            <p key={p} className="text-sm leading-relaxed">
              {p}
            </p>
          ))}
        </section>
      ))}
      {email ? (
        <p className="text-sm">
          {t("contact")}{" "}
          <a href={`mailto:${email}`} className="underline">
            {email}
          </a>
        </p>
      ) : null}
    </main>
  );
}
