# Relatório de testes: fase 2

**Data:** 04/12/2026 · **Ambiente:** app local (`pnpm build` + `pnpm start`) com o Supabase e o Clerk de desenvolvimento · **Ferramenta:** Playwright (Chromium), tela 400 × 860, fuso `America/Sao_Paulo`.

**Resultado:** o ciclo completo funciona de ponta a ponta: fechar fatura, cliente paga por Pix e manda comprovante, dona confirma ou recusa, pagamento sem comprovante, cancelamento de fatura e caixa com lançamentos automáticos e despesas. Os emails são gerados e marcados como enviados na fila. O envio real pelo Resend ainda não foi testado (falta a chave `RESEND_API_KEY` e o acesso ao `api.resend.com` neste ambiente; sem a chave, o app só registra o email no log).

## O que entrou

- **Faturas:** fechar a fatura de um cliente (com desconto/acréscimo e vencimento) ou o mês inteiro de uma vez. Entram todas as vendas em aberto até o fim do mês escolhido. Venda faturada não pode ser cancelada.
- **Pix:** QR Code e copia e cola (BR Code estático com o valor que falta pagar), a partir da chave cadastrada nos Ajustes.
- **Pagamentos:** o cliente informa o pagamento com comprovante (foto ou PDF, até 4 MB, guardado em bucket privado). A dona confirma ou recusa com motivo. A dona também registra pagamento sem comprovante (dinheiro, Pix ou outro), que já entra confirmado.
- **Caixa:** cada pagamento confirmado vira uma entrada automática. A dona lança despesas (ingredientes, embalagens, gás, entrega, outra) e outras entradas. Totais do mês: entradas, saídas e resultado.
- **Email (fila + cron):** fatura emitida (cliente), pagamento informado (dona), pagamento recusado (cliente), fatura quitada (os dois). A fila é processada logo depois de cada ação e por um cron diário, que também marca faturas vencidas.
- **Navegação da loja:** Início · Clientes · Vender · Faturas · Mais (Vendas, Cardápio, Caixa, Ajustes).

## Casos de teste

| # | Fluxo | Passos | Resultado | Evidência |
|---|---|---|---|---|
| 01 | Faturas vazia | Abrir **Faturas** | ✅ "R$ 0,00 a receber", card Fechar o mês, filtros | `01-invoices-empty` |
| 02 | Fechar fatura do cliente | Ficha da Dona Maria → **Fechar fatura deste cliente**, dezembro, desconto R$ 0,40 "arredondamento" | ✅ Vai para a fatura nº 1: vendas R$ 52,40 − 0,40 = **R$ 52,00**, vencimento 03/01/2027 (prazo de 30 dias) | `02`, `03` |
| 04 | Fechar o mês | **Fechar o mês** → dezembro → **Emitir faturas** (pede confirmação) | ✅ "1 fatura emitida." (Seu José, R$ 28,00, vence em 15 dias, o prazo dele) | `04-close-month-done` |
| 05 | Cliente vê a fatura | Cliente abre **Minhas compras** | ✅ Fatura de dezembro de 2026, R$ 52,00, "Em aberto · pagar" | `05-customer-home` |
| 06 | Pix | Abrir a fatura | ✅ QR Code e copia e cola com R$ 52,00 para Ana Souza. Código gerado: `…540552.00…63046276` (CRC conferido) | `06-customer-invoice-pix` |
| 07 | Informar pagamento | Anexar comprovante e **Enviar comprovante** | ✅ "Você informou R$ 52,00. A loja ainda vai confirmar." Status "Pagamento informado" | `07-customer-reported` |
| 08 | A confirmar | Dona abre Faturas | ✅ Aviso "1 pagamento informado aguarda sua confirmação" e filtro **A confirmar** | `08-invoices-to-confirm` |
| 09 | Confirmar | Abrir a fatura → **Ver comprovante** → **Confirmar pagamento** | ✅ Fatura **Paga**, pagamento "Confirmado", entrada de R$ 52,00 no caixa | `09`, `10`, `16` |
| 11 | Pagamento sem comprovante | Fatura do Seu José → **Registrar pagamento** R$ 20,00, dinheiro, "Pagou parte no balcão" | ✅ "Pago em parte", falta R$ 8,00, entrada de R$ 20,00 no caixa | `11-owner-partial-payment` |
| 12 | Despesa | **Mais → Caixa** → Despesa, Gás, R$ 120,00 "Botijão 13 kg" | ✅ Entradas R$ 72,00, saídas R$ 120,00, resultado −R$ 48,00. Entradas automáticas sem botão Apagar | `12-cash` |
| 13 | Mais | Abrir **Mais** | ✅ Vendas, Cardápio, Caixa, Ajustes | `13-more` |
| 14 | Início | Abrir Início | ✅ "A receber R$ 8,00 · fiado + faturas", "Quem mais deve: Seu José R$ 8,00" | `14-dashboard` |
| 15 | Todas as faturas | Filtro **Todas** | ✅ | `15-invoices-all` |
| 18 | Faturas na ficha | Ficha da Dona Maria | ✅ Lista de faturas do cliente | `18-customer-with-invoices` |
| 20 | Recusar pagamento | Nova venda e fatura nº 3 (R$ 23,90); cliente informa; dona → **Recusar…** "O valor não caiu na conta" | ✅ Pagamento "Recusado" com o motivo para os dois lados; a fatura volta a "Em aberto" e o cliente pode mandar de novo | `20`, `21`, `22` |
| 23 | Cancelar fatura | Fatura nº 3 → **Cancelar fatura** "Fatura emitida com erro" | ✅ "Cancelada"; a venda volta para a conta do cliente ("R$ 23,90 a faturar") | `23`, `17` |
| — | Venda faturada | Abrir Vendas | ✅ Vendas faturadas mostram "Faturada" e não têm o botão Cancelar venda | `14` |
| — | Emails | Conferir a fila (`outbox_events`) e o log do servidor | ✅ 7 eventos (3 faturas emitidas, 2 pagamentos informados, 1 recusa, 1 quitação), todos `done` na 1ª tentativa | — |
| — | Cron | `GET /api/cron/outbox` sem o segredo | ✅ 401 | — |

## Testes automáticos

- `pnpm check`: lint, tipos e 56 testes de unidade (inclui BR Code Pix conferido com o exemplo do Banco Central, regras de fatura/pagamento/caixa e montagem dos emails).
- `pnpm test:db`: 44 testes pgTAP novos para faturas, pagamentos, caixa e fila (RLS por papel, cálculo de totais e saldo, status, recusa, cancelamento, entrada automática no caixa, cliente não vê a fila).
- `pnpm build`.

## Banco

Migration `20261206000000_invoices_payments_cash.sql`, aplicada no Supabase de dev pelo MCP. Tabelas `invoices`, `payments`, `cash_entries`, `outbox_events` com RLS e bucket privado `receipts`. Todas as escritas de fatura e pagamento passam por funções no banco (`close_invoice`, `close_month`, `cancel_invoice`, `report_payment`, `review_payment`, `register_owner_payment`).

## Para ligar em produção

1. Criar a chave no Resend e definir `RESEND_API_KEY` e `EMAIL_FROM` (domínio verificado) na Vercel.
2. Definir `CRON_SECRET` (16+ caracteres) e `NEXT_PUBLIC_APP_URL` na Vercel. O cron diário está em `apps/web/vercel.json` (11h UTC, 8h em Brasília).
3. Aplicar a migration no Supabase de produção.

## Limitações conhecidas

- Faturas passam para **Vencida** só quando o cron diário roda.
- O Pix é estático: a confirmação é feita pela dona olhando o comprovante (Pix automático fica para a fase 5).
- O seletor de arquivo e o campo de data usam o idioma do navegador (nos prints, inglês).
