#!/usr/bin/env bash
# Sobe um Postgres descartável, aplica o shim do Supabase + migrations e roda os testes pgTAP.
# Uso: DATABASE_URL=postgres://... scripts/test-db.sh   (sem DATABASE_URL, usa um cluster temporário local)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if [[ -z "${DATABASE_URL:-}" ]]; then
  PGBIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
  TMP="$(mktemp -d)"
  # Postgres não roda como root: usa o usuário "postgres" quando necessário.
  AS=""; if [[ "$(id -u)" == "0" ]]; then AS="runuser -u postgres --"; chown postgres "$TMP"; fi
  trap '$AS "$PGBIN/pg_ctl" -D "$TMP/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT
  $AS "$PGBIN/initdb" -D "$TMP/data" -U postgres -A trust >/dev/null
  $AS "$PGBIN/pg_ctl" -D "$TMP/data" -o "-k $TMP -p 54329 -c listen_addresses=''" -l "$TMP/log" start >/dev/null
  DATABASE_URL="postgresql://postgres@/postgres?host=$TMP&port=54329"
fi

run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q "$@"; }
run -c "drop schema if exists public cascade; create schema public; drop schema if exists private cascade;" >/dev/null 2>&1 || true
run -f "$ROOT/supabase/tests/_shim_supabase.sql"
run -c "create extension if not exists pgtap;"
for f in "$ROOT"/supabase/migrations/*.sql; do run -f "$f"; done

FAILED=0
for t in "$ROOT"/supabase/tests/*.test.sql; do
  echo "== $(basename "$t")"
  OUT="$(psql "$DATABASE_URL" -X -q -t -A -v ON_ERROR_STOP=1 -f "$t" 2>&1)" || FAILED=1
  echo "$OUT"
  if grep -qE '^not ok|Looks like you failed|ERROR' <<<"$OUT"; then FAILED=1; fi
done
exit $FAILED
