# Freguesia

Informal credit (fiado) sales, orders and monthly invoices for small businesses. The store records what it sold, the customer tracks what they owe and pays with Pix.

## Stack
Next.js 16 + React 19 · Clerk · Supabase (Postgres + RLS) · Vercel · pnpm + Turborepo.

## Getting started
```bash
pnpm install
cp .env.example apps/web/.env.local   # fill in the development keys
pnpm dev                              # http://localhost:3000
```
Without Clerk keys the app starts in *keyless* mode for development.

## Quality
```bash
pnpm check     # lint + typecheck + unit tests
pnpm test:db   # migrations + RLS tests (pgTAP) on a throwaway Postgres
pnpm build
```

## Structure
```
apps/web          Next.js (UI, Server Actions, API routes)
packages/core     Domain and use cases (no external dependencies)
packages/infra    Adapters: Supabase, email, WhatsApp, Pix, AI
supabase/         SQL migrations and RLS tests
```

## Conventions
All code is in English: identifiers, file names, routes/URLs, query params, comments, tests, commits and PRs.
Only user-facing text (screens, error messages, user manual) is in Portuguese.

## Documentation
- [User manual](docs/user-manual/README.md) (Portuguese, by role)
- [Phase 1 test report](docs/phase-1/test-report.md)
- [Phase 2 test report](docs/phase-2/test-report.md)
