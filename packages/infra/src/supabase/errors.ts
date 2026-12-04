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
