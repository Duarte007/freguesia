import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { requireArea } from "@/server/auth";

/** Store owners also buy on credit elsewhere: give them a way back to their store. */
export async function MyStoreLink() {
  const ctx = await requireArea("customer");
  if (ctx.user.platformRole === "customer") return null;
  const stores = await ctx.stores.listMine();
  if (stores.length === 0) return null;
  const t = await getTranslations("nav");
  return (
    <Link href="/s" className="rounded-lg px-2 py-1 text-sm font-medium text-brand hover:bg-brand-soft">
      {stores.length > 1 ? t("myStores") : t("myStore")}
    </Link>
  );
}
