import { CUISINES, DateTime, isOpenAt } from "@freguesia/core";
import Link from "next/link";
import { Suspense } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { SearchBox } from "@/components/storefront/search-box";
import { StoreAvatar } from "@/components/storefront/store-avatar";
import { StoreCard } from "@/components/storefront/store-card";
import { EmptyState } from "@/components/ui/card";
import { appContext, storefront } from "@/server/container";

export const metadata = { title: "Explorar lojas" };

type Search = { q?: string; cuisine?: string; neighborhood?: string; open?: string };

/** One string per param (repeated keys arrive as arrays). */
async function readSearch(searchParams: Promise<Record<string, string | string[] | undefined>>): Promise<Search> {
  const sp = await searchParams;
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.slice(0, 80) || undefined;
  };
  return { q: one("q"), cuisine: one("cuisine"), neighborhood: one("neighborhood"), open: one("open") };
}

function chipHref(current: Search, patch: Partial<Search>) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...patch })) if (v) next.set(k, v);
  return `/explore${next.size ? `?${next}` : ""}`;
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${
        active ? "border-brand bg-brand text-brand-foreground" : "border-border bg-surface text-foreground hover:border-brand/40"
      }`}
    >
      {children}
    </Link>
  );
}

/** Stores where the user already buys: one tap to order again. */
async function OrderAgain() {
  const ctx = await appContext();
  if (!ctx) return null;
  const accounts = await ctx.customers.myAccounts();
  if (accounts.length === 0) return null;
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">Peça de novo</h2>
      <div className="scroll-row -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {accounts.map((a) => (
          <Link key={a.storeCustomerId} href={`/stores/${a.storeSlug}`} className="grid w-20 shrink-0 justify-items-center gap-1 text-center">
            <StoreAvatar name={a.storeName} color={null} />
            <span className="line-clamp-2 text-xs">{a.storeName}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

async function Filters({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const neighborhoods = await (await storefront()).neighborhoods();
  return (
    <div className="grid gap-2">
      <SearchBox defaultValue={sp.q ?? ""} />
      <div className="scroll-row -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filtros">
        <Chip href={chipHref(sp, { open: sp.open ? undefined : "1" })} active={Boolean(sp.open)}>
          Aberta agora
        </Chip>
        {CUISINES.map((c) => (
          <Chip key={c.id} href={chipHref(sp, { cuisine: sp.cuisine === c.id ? undefined : c.id })} active={sp.cuisine === c.id}>
            {c.label}
          </Chip>
        ))}
      </div>
      {neighborhoods.length > 1 ? (
        <div className="scroll-row -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Bairros">
          {neighborhoods.map((n) => (
            <Chip key={n.name} href={chipHref(sp, { neighborhood: sp.neighborhood === n.name ? undefined : n.name })} active={sp.neighborhood === n.name}>
              {n.name}
            </Chip>
          ))}
        </div>
      ) : null}
    </div>
  );
}

async function Results({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const repo = await storefront();
  let stores = await repo.search({ query: sp.q, cuisine: sp.cuisine, neighborhood: sp.neighborhood });
  if (sp.open) {
    const now = DateTime.now();
    stores = stores.filter((s) => s.openingHours && isOpenAt(s.openingHours, now));
  }
  const filtered = Boolean(sp.q || sp.cuisine || sp.neighborhood || sp.open);
  if (stores.length === 0)
    return (
      <EmptyState
        title={filtered ? "Nenhuma loja encontrada" : "Ainda não há lojas na vitrine"}
        action={
          filtered ? (
            <Link href="/explore" className="text-sm font-medium text-brand">
              Limpar busca e filtros
            </Link>
          ) : null
        }
      >
        {filtered ? "Tente outro nome, prato ou bairro." : "Quando uma loja abrir as portas para todo mundo, ela aparece aqui."}
      </EmptyState>
    );
  return (
    <section className="grid gap-2" aria-live="polite">
      <h2 className="text-sm text-muted">{filtered ? `${stores.length} ${stores.length === 1 ? "loja" : "lojas"}` : "Lojas"}</h2>
      <div className="grid gap-2">
        {stores.map((s) => (
          <StoreCard key={s.id} store={s} />
        ))}
      </div>
    </section>
  );
}

const ListSkeleton = () => (
  <div className="grid gap-2" aria-hidden>
    {[0, 1, 2].map((i) => (
      <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-foreground/5" />
    ))}
  </div>
);

export default function ExplorePage({ searchParams }: PageProps<"/explore">) {
  const sp = readSearch(searchParams);
  return (
    <main className="mx-auto grid max-w-xl gap-5 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Explorar</h1>
        <Suspense fallback={<span className="size-7" />}>
          <Show when="signed-in">
            <UserButton />
          </Show>
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button type="button" className="rounded-lg px-2 py-1 text-sm font-medium text-brand hover:bg-brand-soft">
                Entrar
              </button>
            </SignInButton>
          </Show>
        </Suspense>
      </header>
      <Suspense fallback={<div className="h-24 animate-pulse rounded-2xl bg-foreground/5" />}>
        <Filters searchParams={sp} />
      </Suspense>
      <Suspense fallback={null}>
        <OrderAgain />
      </Suspense>
      <Suspense fallback={<ListSkeleton />}>
        <Results searchParams={sp} />
      </Suspense>
    </main>
  );
}
