import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** Tells the owner that invoices go out without a Pix QR code until the store saves a Pix key. */
export function NoPixWarning({ storeId, issued = false }: { storeId: string; issued?: boolean }) {
  const t = useTranslations("pix");
  return (
    <p role="status" className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100" data-testid="no-pix-warning">
      {issued ? t("issuedWithoutPix") : t("issueWithoutPix")}{" "}
      <Link href={`/s/${storeId}/settings#pix`} className="font-medium underline">
        {t("setUpPix")}
      </Link>
    </p>
  );
}
