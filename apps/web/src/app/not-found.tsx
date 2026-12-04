import Link from "next/link";

export const metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-3 px-4 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-brand">Freguesia</p>
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-muted">O endereço pode estar errado, ou você não tem acesso a esta página.</p>
      <Link href="/" className="mx-auto mt-2 flex h-11 items-center rounded-xl bg-foreground px-5 font-medium text-background">
        Voltar para o início
      </Link>
    </main>
  );
}
