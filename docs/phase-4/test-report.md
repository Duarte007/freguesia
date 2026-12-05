# Relatório de testes: fase 4

**Data:** 04/12/2026 · **Ambiente:** app local (`pnpm build` + `pnpm start`) com o Supabase e o Clerk de desenvolvimento · **Ferramenta:** Playwright (Chromium), tela 400 × 860, fuso `America/Sao_Paulo`.

**Resultado:** o caminho da fase funciona de ponta a ponta. Um visitante acha a loja na vitrine (até com erro de digitação), monta o pedido no cardápio, entra na conta e envia. A dona vê o pedido na fila, aceita (com ou sem ajuste de entrega e desconto) ou recusa com motivo, e o cliente é avisado por email e por notificação no celular. O app instala na tela inicial e mostra uma página própria quando fica sem internet.

**Limite do teste:** o Chromium do ambiente de testes não consegue criar uma inscrição de push de verdade (o navegador de testes não tem o serviço de push do Google). Por isso o push foi testado em duas metades: (1) o servidor envia de verdade para o serviço de push do Google (FCM), assinado com as chaves VAPID, quando a dona aceita o pedido; (2) o service worker mostra a notificação quando recebe um push. Falta testar num celular de verdade, depois que as chaves VAPID estiverem na Vercel.

## O que entrou

- **Vitrine** (`/explore`): busca por loja ou prato que ignora acento e aceita erro de digitação (pg_trgm + unaccent), filtros por tipo de comida, bairro e "Aberta agora", página pública da loja (`/stores/[slug]`) com cardápio por seção, horário, taxa de entrega e favoritos.
- **Ajustes → Vitrine e pedidos:** quem pode ver a loja, "Receber pedidos pelo app", o que a loja vende, cor da loja e horário de funcionamento.
- **Pedido pelo app:** carrinho com tamanhos, data "para quando" (até 30 dias), observação, desconto do cliente e taxa da loja aplicados pelo banco. O pedido fica **Esperando** até a dona responder; o cliente pode cancelar enquanto espera.
- **Fila da dona** (`Mais → Pedidos do app` e aviso no Início): aceitar, ajustar entrega e desconto, ou recusar com motivo. Pedido aceito vira venda (entra na fatura do mês); recusado não aparece no histórico de vendas.
- **Avisos:** email e push para a dona (pedido novo) e para o cliente (aceito ou recusado; fatura emitida, pagamento confirmado ou recusado).
- **Tela Conta** (`/c/account`, nova aba **Conta**): liga e desliga os avisos neste aparelho e os emails das lojas. No iPhone explica como adicionar à Tela de Início (o iOS só permite push assim). A dona chega por **Mais → Avisos no celular**.
- **PWA:** service worker com página "sem internet", cache dos arquivos estáticos e push. As páginas com dados (fiado, faturas) nunca ficam em cache.
- **Acabamento:** página de erro amigável com "Tentar de novo", foco visível no teclado, transição leve entre páginas e respeito a "reduzir movimento" do sistema.

## Casos de teste

| # | Fluxo | Passos | Resultado | Evidência |
|---|---|---|---|---|
| 01 | Vitrine da loja | Dona: Ajustes → Vitrine e pedidos → Qualquer pessoa, receber pedidos, Marmitas + Saudável, cor verde, Seg a Sex 10h às 22h | ✅ "Loja atualizada." | `01-settings-storefront` |
| 02 | Atalhos da dona | Mais | ✅ "Pedidos do app" e "Ver minha página" | `02-owner-more` |
| 03 | Visitante explora | Abrir `/explore` sem login | ✅ Loja com selo "Aberta agora", "a partir de R$ 8,00" e "Pedido pelo app" | `03-explore-visitor` |
| 04 | Busca com erro | Buscar "feijoda" | ✅ Acha a Marmitas da Tia Ana (prato "Feijoada") | `04-explore-search-typo` |
| 05 | Filtros | Aberta agora + Marmitas | ✅ 1 loja | `05-explore-filters` |
| 06 | Página da loja | Abrir a loja como visitante | ✅ Cardápio por seção, horário, entrega R$ 3,00 | `06-store-page-visitor` |
| 07 | Carrinho | Cliente: favorita, 2× Marmita de frango P + 1× Suco | ✅ Card do carrinho no rodapé com itens, total e **Ver carrinho** (atualizado em 05/12) | `07-store-cart` |
| 08 | Checkout | Para amanhã, "Sem cebola, por favor" | ✅ Total R$ 47,00 (itens + entrega) | `08-checkout` |
| 09 | Pedido enviado | **Enviar pedido** | ✅ "Pedido enviado!" e o pedido **Esperando** | `09-customer-orders-pending` |
| 10 | Favorito | Explorar logado | ✅ "Peça de novo" com as lojas favoritas; coração preenchido no cartão | `10-explore-customer` |
| 11 | Aviso no Início | Dona abre o Início | ✅ "1 pedido pelo app esperando você" com o link **Ver** | `11-owner-dashboard-pending` |
| 12 | Fila | Pedidos do app | ✅ 2 esperando, com observação e conta (itens − desconto + entrega) | `12-owner-orders-queue` |
| 13 | Aceitar com ajuste | Ajustar valores → entrega 0 → **Aceitar com ajustes** | ✅ Aceito por R$ 41,80 | `13-owner-adjust` |
| 14 | Recusar | Recusar → "A feijoada é só na sexta" | ✅ Vai para **Respondidos** | `14-owner-orders-answered` |
| 15 | Vira venda | Mais → Vendas | ✅ O aceito está nas vendas; o recusado não | `15-owner-sales-has-order` |
| 16 | Cliente vê a resposta | Meus pedidos | ✅ "Aceito" e "Recusado" com o motivo; emails registrados no servidor | `16-customer-orders-answered` |
| 17 | Tela Conta | Cliente → aba **Conta** | ✅ Avisos neste aparelho (desligado) e emails das lojas (ligado) | `20-account-off` |
| 18 | Conta da dona | Mais → Avisos no celular | ✅ Mesma tela, com o atalho "Minha loja" para voltar | `21-owner-account`, `22-owner-more` |
| 19 | iPhone | Abrir a Conta com navegador de iPhone | ✅ Explica "Compartilhar → Adicionar à Tela de Início"; o interruptor fica bloqueado | `24-account-iphone` |
| 20 | Push enviado | Inscrição de push do cliente no FCM; cliente pede, dona aceita | ✅ O servidor envia o push assinado (VAPID) ao FCM logo depois da resposta. A inscrição de teste era falsa, então o FCM respondeu 410 e o app apagou a inscrição morta, como esperado (2 s depois do aceite) | log do teste |
| 21 | Notificação | Push entregue ao service worker | ✅ Notificação "Pedido aceito: Marmitas da Tia Ana aceitou seu pedido." | log do teste |
| 22 | Sem internet | Desligar a rede e abrir Meus pedidos | ✅ "Você está sem internet" com **Tentar de novo** | `23-offline` |

Testes automáticos: `pnpm check` (lint, tipos, 92 testes do core e 4 do infra) e `pnpm test:db` (pgTAP, inclusive `rls_storefront`, `rls_customer_orders` e `rls_push`), todos passando.

## Banco de dados

Migrations aplicadas no Supabase de desenvolvimento (o mesmo da produção) pelo MCP: `storefront`, `customer_orders`, `phase4_review_fixes`, `push_notifications` e `email_preference` (a escolha "E-mails das lojas" fica na conta e vale também para lojas novas).

## Pendências para a produção

- **Chaves VAPID na Vercel** (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e, opcional, `VAPID_SUBJECT`). Sem elas o app funciona e manda só email; a tela Conta mostra "Os avisos no celular ainda não foram ativados".
- Testar o push num celular de verdade (Android com Chrome, e iPhone com o app na Tela de Início).

## Evidências

| | | |
|---|---|---|
| ![](../images/phase-4/03-explore-visitor.png) | ![](../images/phase-4/04-explore-search-typo.png) | ![](../images/phase-4/06-store-page-visitor.png) |
| ![](../images/phase-4/07-store-cart.png) | ![](../images/phase-4/08-checkout.png) | ![](../images/phase-4/09-customer-orders-pending.png) |
| ![](../images/phase-4/12-owner-orders-queue.png) | ![](../images/phase-4/13-owner-adjust.png) | ![](../images/phase-4/16-customer-orders-answered.png) |
| ![](../images/phase-4/20-account-off.png) | ![](../images/phase-4/24-account-iphone.png) | ![](../images/phase-4/23-offline.png) |

## Revisão de código

A revisão do PR achou 9 pontos, todos corrigidos:

- **Celular compartilhado:** ao sair da conta, o aparelho para de receber os avisos; quem entra depois assume os avisos do aparelho.
- **"E-mails das lojas" desligado** agora vale para lojas novas (convite ou primeiro pedido) e para quem ainda não é cliente de nenhuma loja.
- **Avisos não se apagam mais em silêncio:** cada pedido novo tem o próprio aviso, faturas de lojas diferentes não se substituem, e um aviso atualizado toca de novo.
- O push sai mesmo se o email falhar, e só uma vez.
- Tocar no aviso abre a página certa mesmo depois de recarregar o app; o cache de arquivos não cresce sem limite; a barra fixa da venda não pula ao abrir; o iPad recebe a dica de instalar.
