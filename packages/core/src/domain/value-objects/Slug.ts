import { DomainError } from "../../shared/result";

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Gera um slug de URL a partir de um nome: "Marmitas da Tiá!" -> "marmitas-da-tia". */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export function assertSlug(slug: string): string {
  if (!SLUG_RE.test(slug) || slug.length < 3) {
    throw new DomainError("slug.invalid", "Endereço inválido: use letras minúsculas, números e hífens (mín. 3).");
  }
  return slug;
}
