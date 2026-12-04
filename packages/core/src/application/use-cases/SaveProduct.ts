import type { Product } from "../../domain/entities/Catalog";
import { DomainError } from "../../shared/result";
import type { CatalogRepository, SaveProductInput } from "../ports/CatalogRepository";

/** Validates and saves a product with its variants. Every product has at least one active variant and exactly one default. */
export class SaveProduct {
  constructor(private readonly catalog: CatalogRepository) {}

  async execute(input: SaveProductInput): Promise<Product> {
    const name = input.name.trim();
    if (!name) throw new DomainError("product.name_required", "Informe o nome do produto.");
    const variants = input.variants
      .map((v) => ({ ...v, name: v.name.trim() || "Único" }))
      .filter((v) => v.priceCents !== undefined);
    if (variants.length === 0) throw new DomainError("product.no_variants", "Cadastre ao menos um tamanho/preço.");
    for (const v of variants) {
      if (!Number.isInteger(v.priceCents) || v.priceCents < 0) {
        throw new DomainError("product.invalid_price", `Preço inválido em "${v.name}".`);
      }
    }
    const names = variants.map((v) => v.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      throw new DomainError("product.duplicate_variant", "Há duas variações com o mesmo nome.");
    }
    const active = variants.filter((v) => v.isActive);
    if (active.length === 0) throw new DomainError("product.no_active_variant", "Deixe ao menos uma variação ativa.");
    const defaultIdx = variants.findIndex((v) => v.isDefault && v.isActive);
    const pick = defaultIdx >= 0 ? defaultIdx : variants.indexOf(active[0]!);
    return this.catalog.saveProduct({
      ...input,
      name,
      description: input.description?.trim() || null,
      variants: variants.map((v, i) => ({ ...v, isDefault: i === pick })),
    });
  }
}
