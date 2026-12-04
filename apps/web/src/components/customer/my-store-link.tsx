import Link from "next/link";
import { requireArea } from "@/server/auth";

/** Store owners also buy on credit elsewhere: give them a way back to their store. */
export async function MyStoreLink() {
  const ctx = await requireArea("customer");
  if (ctx.user.platformRole === "customer") return null;
  const stores = await ctx.stores.listMine();
  if (stores.length === 0) return null;
  return (
    <Link href="/s" className="rounded-lg px-2 py-1 text-sm font-medium text-brand hover:bg-brand-soft">
      {stores.length > 1 ? "Minhas lojas" : "Minha loja"}
    </Link>
  );
}
