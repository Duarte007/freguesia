import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">Freguesia</p>
      <title>{`${t("title")} · Freguesia`}</title>
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-muted">{t("body")}</p>
      <Link href="/" className="mx-auto mt-2 flex h-11 items-center rounded-xl bg-foreground px-5 font-medium text-background">
        {t("home")}
      </Link>
    </main>
  );
}
