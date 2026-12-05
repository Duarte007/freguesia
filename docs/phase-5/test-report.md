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

## Parte 2: relatórios, planilhas e cobrança automática

**Resultado:** a dona tem uma tela de **Relatórios** com o resumo do mês, o gráfico de entradas e saídas dos últimos 6 meses, o que está a receber e os mais vendidos, e baixa as planilhas de vendas, faturas e caixa do mês. A cobrança ficou automática: lembrete antes do vencimento e semanal depois de vencida, e o fechamento do mês no dia 1º para quem ligar a opção.

### O que entrou

- **Relatórios** (`/s/[storeId]/reports`, em **Mais → Relatórios**): vendido no mês, entrou, saiu e resultado do caixa, a receber agora (com o que já venceu), gráfico de barras dos últimos 6 meses com valores ao tocar, tabela com os mesmos números (também para leitores de tela) e os 5 mais vendidos. Funciona no modo escuro.
- **Planilhas CSV** (`/s/[storeId]/reports/export?kind=sales|invoices|cash&month=AAAA-MM`): separador `;`, valores como `52,40` e BOM UTF-8, para abrir com acentos no Excel. Textos que começam com `=`, `+`, `-` ou `@` são neutralizados (não viram fórmula).
- **Banco:** `store_monthly_report`, `store_top_products` e `store_receivables` somam no banco, com RLS e só para membros da loja e super admin (cliente não vê totais da loja). Meses contados no horário de São Paulo.
- **Cobrança automática** (Ajustes → **Cobrança**): **Lembrar o cliente de pagar** (padrão ligado) manda email e aviso no celular 3 dias antes do vencimento e uma vez por semana enquanto a fatura estiver vencida, só se ainda houver saldo. **Fechar o mês sozinho** (padrão desligado) fecha o mês anterior no dia 1º. Os dois rodam no cron diário (`/api/cron/outbox`, 8h de Brasília), que também marca as faturas vencidas.

### Casos de teste

| # | Fluxo | Passos | Resultado | Evidência |
|---|---|---|---|---|
| 17 | Ajustes de cobrança | Dona abre Ajustes da loja | ✅ Card **Cobrança** com os dois interruptores e explicação | `12-owner-billing-settings` |
| 18 | Link em Mais | Mais → **Relatórios** | ✅ Abre a tela de relatórios | log do teste |
| 19 | Resumo do mês | Dezembro | ✅ Vendido R$ 230,30 (8 vendas), entrou R$ 119,80, saiu R$ 120,00, resultado -R$ 0,20, a receber R$ 8,00 sem atraso | `13-owner-reports` |
| 20 | Gráfico | Tocar na barra de novembro | ✅ Balão "Novembro de 2026: entrou R$ 1.260,00, saiu R$ 810,00, resultado R$ 450,00"; os outros meses ficam apagados | `14-owner-reports-tooltip` |
| 21 | Outro mês | Seta ← até novembro | ✅ Resumo e mais vendidos de novembro | `15-owner-reports-november` |
| 22 | Modo escuro | Celular em modo escuro | ✅ Cores próprias do modo escuro, legíveis | `16-owner-reports-dark` |
| 23 | Planilha de vendas | Baixar **Vendas** | ✅ `marmitas-da-tia-ana-vendas-2026-12.csv`, BOM, 9 vendas com itens, descontos e observação | log do teste |
| 24 | Planilha de faturas | Baixar **Faturas** | ✅ 5 faturas, com pago e falta pagar (ex.: Seu José: 28,00 / 20,00 / 8,00) | log do teste |
| 25 | Planilha do caixa | Baixar **Caixa** | ✅ 6 lançamentos, despesa negativa (`-120,00`) | log do teste |
| 26 | Pedido inválido | `kind=foo` | ✅ Erro 400 | log do teste |
| 27 | Cliente não baixa | Cliente abre o link da planilha e a tela | ✅ Redirecionado para fora da área da loja | log do teste |

Os meses de julho a novembro do gráfico usam lançamentos de caixa de teste ("Teste E2E") na loja de teste.

**Lembretes e fechamento automático:** testados no banco (`rls_billing_automation`, 12 testes: só o backend roda os jobs, fechamento só no dia 1º e sem repetir, lembrete uma vez antes do vencimento e semanal depois, loja com lembrete desligado fica de fora) e na regra que monta os emails e avisos (`Invoicing.test.ts`). O cron não foi rodado localmente porque o banco de desenvolvimento é o mesmo da produção e mandaria emails de verdade; ele roda sozinho às 8h depois do deploy.

Testes automáticos: `pnpm check` (lint, tipos, 105 testes do core e 4 do infra) e `pnpm test:db` (pgTAP, inclusive `rls_billing_automation` com 12 e `rls_reports` com 11 testes), todos passando.

### Revisão de código (parte 2)

A revisão achou 9 pontos, todos corrigidos (migration `billing_review_fixes`):

- As planilhas paravam em 1000 linhas (limite do Supabase por consulta) sem avisar. Agora a leitura é feita em páginas até 5000 linhas, e a última linha avisa se o mês passou disso.
- O lembrete semanal de fatura vencida podia sair a cada 8 dias (comparava horários exatos). Agora conta pela data em São Paulo.
- Se o cron falhasse no dia 1º, o mês não fechava sozinho. Agora o job tenta de novo até o dia 7, uma vez por loja e mês (`stores.auto_closed_month`), e também fecha lojas suspensas (faturas continuam funcionando na suspensão).
- O cron diário ganhou tempo máximo (300 s), confere os comprovantes parados antes da fila e para a fila antes do limite.
- Lojas que já existiam começam com o lembrete desligado (não mandar cobrança que a dona não escolheu); lojas novas começam ligado.
- O lembrete "vence em breve" não sai no mesmo dia em que a fatura é emitida.
- "Mais vendidos" explica que o valor é antes de descontos e entrega.
- O gráfico passou a expor os meses para leitores de tela (`role="group"`).

**Banco de dados:** migrations `billing_automation`, `store_reports` e `billing_review_fixes` aplicadas no Supabase de desenvolvimento (o mesmo da produção) pelo MCP.
