# Relatório de testes: fase 3

**Data:** 04/12/2026 · **Ambiente:** app local (`pnpm build` + `pnpm start`) com o Supabase e o Clerk de desenvolvimento · **Ferramenta:** Playwright (Chromium), tela 400 × 860, fuso `America/Sao_Paulo`.

**Resultado:** a conferência automática de comprovantes funciona de ponta a ponta. Os comprovantes de teste são classificados corretamente e um comprovante repetido é sempre bloqueado. Comprovantes em PDF (o formato que os apps de banco exportam) são lidos sem IA. Fotos e prints precisam da leitura com IA (Claude), que fica ligada quando a chave `ANTHROPIC_API_KEY` existir; sem ela, a foto vai para a dona conferir com o aviso "Conferir com atenção". A leitura de imagem com IA ainda não foi testada de verdade, porque falta a chave neste ambiente.

## O que entrou

- **Conferência automática:** todo pagamento com comprovante (do cliente ou lançado pela dona) é conferido logo depois do envio, em segundo plano. O app calcula a impressão digital do arquivo (sha256), lê os dados (valor, data, quem recebeu, chave Pix, quem pagou, ID da transação), passa pelas 7 regras e dá uma nota de 0 a 1.
- **Regras** (cada uma é uma classe `ValidationRule`; pesos em configuração):

  | Regra | Passa quando | Se falhar |
  |---|---|---|
  | Valor | valor lido = valor informado, e informado ≤ saldo | bloqueia |
  | Data depois da fatura | data ≥ emissão − 3 dias | atenção |
  | Data não é no futuro | data ≤ hoje (SP) | bloqueia |
  | Data igual à informada | ± 1 dia | atenção |
  | Recebedor é a loja | nome (sem acento, parcial) ou chave Pix batem com o Pix da loja | atenção |
  | Comprovante não repetido | mesmo arquivo ou mesmo ID de transação nunca usados na loja | bloqueia |
  | Comprovante legível | o leitor teve confiança ≥ 0,6 | atenção |

  Regra que bloqueia zera a nota e o app sugere recusar. "Tudo confere" só quando todas as regras passam e a nota é ≥ 0,9.
- **Leitura:** PDF com texto é lido direto, sem IA e sem custo. Foto, print ou PDF escaneado vão para o Claude (visão) quando há chave.
- **Fila da dona:** o filtro **A confirmar** virou a fila de conferência, com o parecer de cada pagamento e o que falhou. Na fatura, cada pagamento mostra o semáforo por regra e os dados lidos.
- **Confirmar sozinho (opcional, desligado):** em Ajustes, a dona pode deixar o app confirmar pagamentos cujo comprovante passou em tudo. O resto continua esperando ela.
- **Rede de segurança:** o cron diário reconfere comprovantes que ficaram pendentes.

## Casos de teste

| # | Fluxo | Passos | Resultado | Evidência |
|---|---|---|---|---|
| 01 | Cliente manda PDF | Fatura nº 5 (R$ 47,80) → valor R$ 20,00 → anexa o PDF do banco | ✅ O seletor de arquivo mostra o nome do arquivo em português | `01-customer-report-pdf` |
| 02 | Pagamento informado | **Enviar comprovante** | ✅ "Pagamento informado" | `02-customer-reported` |
| 03 | Fila da dona | Faturas → **A confirmar** | ✅ Dona Maria, R$ 20,00, **Tudo confere** | `03-review-queue` |
| 04 | Semáforo | Abrir a fatura | ✅ 7 regras verdes, nota 1, dados lidos do PDF (valor, data, recebedor, pagador, ID). Dona confirma | `04-owner-check-approve` |
| 05 | Comprovante repetido | Cliente manda o mesmo PDF de novo (R$ 20,00) | ✅ **Sugerimos recusar**, nota 0, "Este mesmo arquivo já foi enviado em outro pagamento desta loja". Dona recusa com o motivo "Comprovante repetido" | `05-owner-check-image-and-duplicate` |
| 06 | Foto sem IA | Cliente manda um print (PNG) de R$ 7,80 | ✅ **Conferir com atenção**, nota 0,1: regras de leitura em cinza ("não verificado"), "Comprovante legível" em amarelo. Dona confere a imagem e confirma | `05-owner-check-image-and-duplicate` |
| 07 | Confirmar sozinho | Ajustes → **Confirmar sozinho quando tudo bater** → Salvar | ✅ "Loja atualizada." | `06-settings-auto-confirm` |
| 08 | Confirmação automática | Cliente manda um PDF novo de R$ 20,00 | ✅ Pagamento "confirmado sozinho", fatura **Paga** sem a dona tocar em nada | `07-owner-invoice-paid-auto` |
| 09 | Visão do cliente | Cliente abre a fatura | ✅ Paga; o recusado aparece com "Motivo: Comprovante repetido". O cliente não vê a conferência automática | `08-customer-invoice-paid` |
| 10 | Caixa | Mais → Caixa | ✅ Uma entrada automática por pagamento confirmado (R$ 20,00 + R$ 7,80 + R$ 20,00) | `09-cash` |
| — | Comprovantes antigos | Migration conferiu os comprovantes da fase 2 | ✅ Entram na fila e são conferidos | — |

Ao fim do teste a opção **Confirmar sozinho** foi desligada de novo (é o padrão).

## Revisão de navegação e UI/UX (PR #8, já no main)

Percorri as 32 telas dos três perfis (dona, cliente, super admin) e corrigi:

| Problema | Correção | Evidência |
|---|---|---|
| Vendas, Cardápio, Caixa e Ajustes (dentro de **Mais**) não tinham como voltar | Botão "‹ Mais" padronizado em todas as telas internas | `10-nav-more`, `11-nav-sales-month` |
| Seletor de mês diferente em Vendas (`12/2026`) e Caixa | Um componente só, com o nome do mês | `11-nav-sales-month` |
| "Ajustes da loja" embaixo do nome parecia título de página | Nome da loja leva ao Início; engrenagem abre Ajustes | `15-nav-dashboard-header` |
| Valores do Início quebravam em duas linhas ("R$ / 128,20") | Cabe numa linha | `15-nav-dashboard-header` |
| Seletor de arquivo em inglês ("Choose File") | Seletor próprio em português, com o nome do arquivo | `01-customer-report-pdf` |
| Dona abrindo o link de fatura do cliente via a tela do cliente (com o formulário de pagamento) | Vai para a visão da loja | — |
| Dona em **Minhas compras** não tinha como voltar para a loja | Link "Minha loja"; **Mais** ganhou "Minhas compras" e "Trocar de loja" | `12-nav-customer-my-store` |
| Painel do admin sem lista de lojas (só por URL) | Lista de lojas; início mostra "Painel do admin"; na loja, "Sair da loja" | `13-nav-admin-stores`, `14-nav-admin-read-only` |

## Testes automáticos

- `pnpm check`: lint, tipos e **79 testes** de unidade. Novos: 12 das regras e do leitor de texto (3 formatos de banco), 5 do caso de uso `ValidateReceipt`, 4 com os **comprovantes de exemplo** em `packages/infra/test/fixtures/receipts/` (PDF certo → aprova; valor errado → recusa; data futura → recusa; outro recebedor → atenção; foto sem IA → atenção; repetido → sempre recusa).
- `pnpm test:db`: **18 testes pgTAP novos** (`rls_receipts.test.sql`): cliente não vê a conferência, dona e super admin veem, outra loja não vê, só o serviço grava resultado, fila criada por gatilho, confirmação automática só com a opção ligada e parecer "approve", sem confirmar duas vezes.
- `pnpm build`.

## Banco

Migration `20261207000000_receipt_validation.sql`, aplicada pelo MCP (o Supabase de dev é o mesmo da produção). Tabela `payment_receipts` (RLS: só membros da loja e super admin leem; ninguém escreve pela API), coluna `payments.auto_confirmed`, gatilho que cria a conferência e o evento `receipt.validate`, e a função `save_receipt_validation` (só service role). A opção `stores.auto_confirm_receipts` já existia desde a fase 0.

Decisão de modelagem: o status do pagamento continua `reported` / `confirmed` / `rejected`; o parecer (`approve` / `review` / `reject`) fica no comprovante. Assim nada do que já existia mudou de comportamento.

## Para ligar a leitura de fotos

1. Criar a chave em console.anthropic.com e adicionar `ANTHROPIC_API_KEY` na Vercel (sensível) e no ambiente de dev.
2. Liberar `api.anthropic.com` na rede do ambiente de dev para testar.

Custo estimado: cerca de US$ 0,02 a 0,05 por foto de comprovante (uns R$ 0,10 a 0,30) com o modelo padrão, Claude Opus 5.5 com esforço baixo. PDFs com texto não usam IA.
