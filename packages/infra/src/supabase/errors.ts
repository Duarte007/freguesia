import { DomainError } from "@freguesia/core";

interface PgError {
  code?: string;
  message: string;
}

/** Traduz erros do Postgres/PostgREST para DomainError com mensagem para a UI. */
export function toDomainError(e: PgError): DomainError {
  switch (e.code) {
    case "42501":
      return new DomainError("forbidden", "Você não tem permissão para isso.");
    case "23505":
      return new DomainError("conflict", "Já existe um registro com esses dados.");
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

/** Como check, mas exige uma linha (insert/update ... single). */
export function checkOne<T>(res: { data: T; error: PgError | null }): NonNullable<T> {
  const data = check(res);
  if (data === null || data === undefined) throw new DomainError("not_found", "Registro não encontrado.");
  return data;
}
