# Freguesia: guia para agentes

App de vendas fiado, pedidos e faturas mensais para pequenos negócios (multi-loja).
Plano completo: ver `docs/` e o documento de planejamento do projeto.

## Arquitetura (clean architecture)
- `packages/core`: domínio + casos de uso + ports. **Sem dependências externas** (só Day.js dentro de `shared/date`).
- `packages/infra`: adapters (Supabase, Resend, WhatsApp, Pix, IA). Depende de `core`, nunca do app.
- `apps/web`: Next.js 16 (App Router). Server Actions só fazem: auth → validação Zod → caso de uso.
- Composition root: `apps/web/src/server/container.ts`.
- Fronteiras e regras de data são garantidas por ESLint (`eslint.shared.mjs`).

## Regras
- Datas: **sempre** `DateTime` de `@freguesia/core/date`. Proibido `new Date()`, `Date.now()` e importar `dayjs` fora dela.
- Dinheiro: `Money` (centavos inteiros). Nunca float.
- Toda tabela nova: RLS ligado + testes pgTAP em `supabase/tests/`.
- Next.js 16: `middleware` virou `src/proxy.ts`; Cache Components ligado (acesso a auth/dados dentro de `<Suspense>`).
- Clerk v7 (Core 3): use `<Show when="signed-in">`, não `SignedIn`/`SignedOut`.

## Comandos
- `pnpm check` (lint + tipos + testes), `pnpm build`, `pnpm test:db` (Postgres local + pgTAP).
