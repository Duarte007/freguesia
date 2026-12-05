import { DomainError } from "@freguesia/core";

interface PgError {
  code?: string;
  message: string;
}

/** Maps Postgres/PostgREST errors to a DomainError with a UI-facing message. */
export function toDomainError(e: PgError): DomainError {
  switch (e.code) {
    case "42501":
      return new DomainError("forbidden", "Você não tem permissão para isso.");
    case "23505":
      return new DomainError("conflict", "Já existe um registro com esses dados.");
    case "P0001": // raise exception with a user-facing message
      return new DomainError("rule", e.message);
    case "23514":
    case "22023":
      return new DomainError("invalid", e.message);
    default:
      return new DomainError("db_error", e.message);
  }
}

export function check<T>(res: { data: T; error: PgError | null }): T {
  if (res.error) throw toDomainError(res.error);
  return res.data;
}

/** Like check, but requires a row (insert/update ... single). */
export function checkOne<T>(res: { data: T; error: PgError | null }): NonNullable<T> {
  const data = check(res);
  if (data === null || data === undefined) throw new DomainError("not_found", "Registro não encontrado.");
  return data;
}

/** PostgREST returns at most `max_rows` (1000 on Supabase) per request. */
const PAGE = 1000;

/**
 * Reads up to `limit` rows in pages of 1000. `page(from, to)` must build a fresh, deterministically
 * ordered query with `.range(from, to)`.
 */
export async function readPaged<T>(
  limit: number,
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PgError | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < limit) {
    const size = Math.min(PAGE, limit - rows.length);
    const got = check(await page(rows.length, rows.length + size - 1)) ?? [];
    rows.push(...got);
    if (got.length < size) break;
  }
  return rows;
}
