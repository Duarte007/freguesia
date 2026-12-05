# Relatório de testes: fase 5

**Data:** 04 e 05/12/2026 · **Ambiente:** app local (`pnpm build` + `pnpm start`) com o Supabase e o Clerk de desenvolvimento · **Ferramenta:** Playwright (Chromium), tela 400 × 860, fuso `America/Sao_Paulo`.

## Parte 1: painel do super admin

**Resultado:** o painel funciona de ponta a ponta. O super admin vê os números da plataforma, suspende e reativa lojas com motivo, muda papéis e entra no app como outra pessoa para dar suporte. Cada ação fica num histórico que ninguém altera pelo app. As regras valem no banco de dados, não só nas telas: uma loja suspensa não consegue vender nem por fora do app.

### O que entrou

- **Visão geral** (`/admin`): usuários (e novos em 30 dias), donos, lojas ativas e suspensas, vendas e pedidos pelo app em 30 dias, fiado em aberto e as últimas ações.
- **Lojas** (`/admin/stores`): lista com situação; ficha com a dona, links para a loja (só leitura) e para a página pública, suspender com motivo ou reativar, e o histórico da loja.
- **Suspensão:** a loja sai da vitrine e não registra vendas, pedidos, produtos nem clientes novos (bloqueado no banco por gatilho). Faturas, pagamentos e caixa continuam, para as dívidas antigas poderem ser pagas. A dona vê um aviso com o motivo.
- **Usuários** (`/admin/users`): busca por nome ou email sem acento; ficha com as lojas, troca de papel com motivo (o banco muda primeiro e o Clerk é atualizado em seguida) e **Ver o app como…** (impersonation do Clerk, 30 minutos, só leitura).
- **Histórico** (`/admin/audit`): últimas 100 ações, com quem fez, alvo, motivo e hora.
- **Proteções:** só super admin chama as funções (erro 42501 para os outros); ninguém muda o próprio papel; dono com loja não vira cliente; não dá para entrar como outro super admin; o histórico não aceita escrita direta.

### Casos de teste

| # | Fluxo | Passos | Resultado | Evidência |
|---|---|---|---|---|
| 01 | Visão geral | Admin abre `/admin` | ✅ 4 usuários, 1 loja ativa, R$ 230,30 em 8 vendas, 5 pedidos pelo app, R$ 8,00 em aberto | `01-admin-overview` |
| 02 | Lojas | Aba Lojas | ✅ Marmitas da Tia Ana, "Ativa", "na vitrine" | `02-admin-stores` |
| 03 | Ficha da loja | Abrir a loja | ✅ Dona, vitrine, links e formulário de suspensão | `03-admin-store-detail` |
| 04 | Motivo obrigatório | **Suspender loja** sem motivo | ✅ O campo obrigatório impede o envio | log do teste |
| 05 | Suspender | Motivo "Teste do suporte: cobrança em análise" | ✅ "Loja suspensa.", selo "Suspensa", motivo e histórico | `04-admin-store-suspended` |
| 06 | Aviso para a dona | Dona abre o Início | ✅ "Esta loja está suspensa" com motivo e o que continua funcionando | `05-owner-suspended-banner` |
| 07 | Fora da vitrine | Visitante abre Explorar | ✅ A loja não aparece | log do teste |
| 08 | Venda bloqueada | Dona tenta lançar uma venda | ✅ "Esta loja está suspensa. Fale com o suporte do Freguesia." | `10-owner-sale-blocked` |
| 09 | Reativar | **Reativar loja** | ✅ "Loja reativada." | log do teste |
| 10 | Busca | Usuários → "cliente" | ✅ Joao Cliente | `06-admin-users-search` |
| 11 | Mudar papel | Cliente → Dono de loja ("Teste E2E") e de volta | ✅ "Papel atualizado…"; o banco termina com `customer` | `07-admin-user-detail` |
| 12 | Dono com loja | Maria Dona → Cliente | ✅ "Este usuário ainda tem loja (mesmo suspensa) e continua como dono enquanto ela existir." | `08-admin-role-blocked` |
| 13 | Histórico | Aba Histórico | ✅ Suspendeu, reativou, mudou papel ×2, com motivos | `09-admin-audit` |
| 14 | Ver como cliente | Ficha do cliente → **Ver o app como Joao** | ✅ Abre "Minhas compras" do cliente com a faixa amarela "somente leitura" | `11-impersonation-banner` |
| 15 | Nada muda no modo suporte | Vendo como cliente, mudar "E-mails das lojas" | ✅ Bloqueado com mensagem | log do teste |
| 16 | Só admin | Dona abre `/admin` | ✅ Volta para o início | log do teste |

Testes automáticos: `pnpm check` (lint, tipos, 97 testes do core e 4 do infra) e `pnpm test:db` (pgTAP, inclusive `rls_admin` com 20 testes), todos passando.

**Banco de dados:** migration `admin_console` aplicada no Supabase de desenvolvimento (o mesmo da produção) pelo MCP.

**Observação:** os testes de impersonation usaram 3 das 5 entradas gratuitas do mês no Clerk de desenvolvimento.

### Revisão de código (parte 1)

A revisão achou 8 pontos, todos corrigidos e aplicados no banco (`admin_review_fixes`):

- O motivo da suspensão saiu da tabela de lojas (que os clientes da loja leem) e foi para uma tabela que só a dona e os admins leem.
- "Ver o app como" só entra no histórico quando o Clerk libera o acesso; se o limite do mês acabar, aparece uma mensagem clara.
- Na loja suspensa, pausar ou remover produto mostra a mensagem em vez de abrir a tela de erro.
- A ficha do usuário lista todas as lojas dele (não só entre as 200 mais novas).
- Mensagem certa para dono com loja suspensa, texto certo sobre clientes da loja suspensa, histórico sem link para itens removidos e números da visão geral sem lojas apagadas.
- Também corrigido um teste de faturas que falhava entre 21h e meia-noite de São Paulo (comparava a data em UTC).
