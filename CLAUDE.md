# Freguesia: agent guide

Informal credit (fiado) sales, orders and monthly invoices for small businesses (multi-store).
Full plan: see `docs/` and the project planning document.

## Language
- **All code in English**: identifiers, file and folder names, routes/URLs (`/s/[storeId]/menu`, `/customers`, `/sell`, `/sales`, `/settings`), query params, comments, SQL comments, test names, commits, branches and PRs.
- Only user-facing text is in Portuguese: UI copy, error messages shown to users, the user manual.

## Architecture (clean architecture)
- `packages/core`: domain + use cases + ports. **No external dependencies** (only Day.js inside `shared/date`).
- `packages/infra`: adapters (Supabase, Clerk, Resend, WhatsApp, Pix, AI). Depends on `core`, never on the app.
- `apps/web`: Next.js 16 (App Router). Server Actions only do: auth → Zod validation → use case.
- Composition root: `apps/web/src/server/container.ts` (`appContext()` builds per-request repositories with the user's token).
- The database role is the source of truth; `EnsureUserFromAuth` syncs users lazily on first request and mirrors the role to Clerk.
- Boundaries and date rules are enforced by ESLint (`eslint.shared.mjs`).

## Rules
- Dates: **always** `DateTime` from `@freguesia/core/date`. `new Date()`, `Date.now()` and importing `dayjs` elsewhere are forbidden.
- Money: `Money` (integer cents). Never floats.
- Every new table: RLS enabled + pgTAP tests in `supabase/tests/`.
- Orders are written only through the `register_sale` / `cancel_order` RPCs (prices read from the database).
- Next.js 16: `middleware` is now `src/proxy.ts`; Cache Components are on (auth/data access inside `<Suspense>`).
- Clerk v7 (Core 3): use `<Show when="signed-in">`, not `SignedIn`/`SignedOut`.
- Env vars: Next.js reads only `apps/web/.env.local`; new vars must be added to `globalEnv` in `turbo.json`.

## Commands
- `pnpm check` (lint + types + tests), `pnpm build`, `pnpm test:db` (local Postgres + pgTAP).
