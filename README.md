# Freguesia

Vendas fiado, pedidos e faturas mensais para pequenos negócios. A loja registra o que vendeu, o cliente acompanha quanto deve e paga com Pix.

## Stack
Next.js 16 + React 19 · Clerk · Supabase (Postgres + RLS) · Vercel · pnpm + Turborepo.

## Começando
```bash
pnpm install
cp .env.example apps/web/.env.local   # preencha as chaves de desenvolvimento
pnpm dev                              # http://localhost:3000
```
Sem chaves do Clerk, o app sobe em modo *keyless* para desenvolvimento.

## Qualidade
```bash
pnpm check     # lint + typecheck + testes unitários
pnpm test:db   # migrations + testes de RLS (pgTAP) num Postgres descartável
pnpm build
```

## Estrutura
```
apps/web          Next.js (UI, Server Actions, rotas de API)
packages/core     Domínio e casos de uso (sem dependências externas)
packages/infra    Adapters: Supabase, email, WhatsApp, Pix, IA
supabase/         Migrations SQL e testes de RLS
```
