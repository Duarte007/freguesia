"use client";
import Link from "next/link";
import { useEffect } from "react";

/** Friendly fallback when a page fails to render, with a retry that keeps the user where they are. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">Freguesia</p>
      <h1 className="text-2xl font-semibold">Algo deu errado</h1>
      <p className="text-muted">Não conseguimos abrir esta página agora. Seus dados estão seguros. Tente de novo em instantes.</p>
      {error.digest ? <p className="text-xs text-muted">Código: {error.digest}</p> : null}
      <div className="mt-2 flex justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="flex h-11 items-center rounded-xl bg-brand px-5 font-medium text-brand-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Tentar de novo
        </button>
        <Link href="/" className="flex h-11 items-center rounded-xl border border-border px-5 font-medium">
          Início
        </Link>
      </div>
    </main>
  );
}
