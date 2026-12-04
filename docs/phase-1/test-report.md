# Relatório de testes: fase 1

**Data:** 04/12/2026 · **Ambiente:** app local (`pnpm build` + `pnpm start`) apontando para o Supabase de desenvolvimento (`lidlkkqwakbcoxsqwulw`) e o Clerk de desenvolvimento (`adjusted-sunfish-1897`) · **Ferramenta:** Playwright (Chromium), tela de celular 400 × 860, fuso `America/Sao_Paulo`.

**Resultado:** todos os fluxos da fase 1 funcionam de ponta a ponta depois das correções do [PR #4](https://github.com/Duarte007/freguesia/pull/4). Antes delas, **não era possível criar uma loja** pelo app.

## Como foi testado

- Três usuários de teste criados no Clerk dev: `e2e-dona+clerk_test@example.com` (dona de loja), `e2e-cliente+clerk_test@example.com` (cliente) e `e2e-admin+clerk_test@example.com` (super admin, papel definido no banco).
- O login nos testes usa *sign-in tokens* do Clerk (o Clerk dev pede código por email ao entrar de um aparelho novo).
- Cada fluxo foi executado na interface, como uma pessoa faria, e os valores foram conferidos no banco quando fazia sentido (ex.: chave Pix salva).
- Os prints estão em [`docs/images/phase-1/`](../images/phase-1/). Os nomes começam com o número do caso.

## Casos de teste

| # | Fluxo | Passos | Resultado | Evidência |
|---|---|---|---|---|
| 00 | Entrada | Abrir o app sem login; abrir Entrar e Registre-se | ✅ Telas em português | `00-home-signed-out`, `00-sign-in`, `00-sign-up` |
| 01 | Onboarding | Logado como cliente, tocar em **Minha loja** → "Quero vender" → preencher e **Criar minha loja** | ✅ Depois do PR #4 (antes: "Você não tem permissão para isso.") | `01`…`04` |
| 05 | Onboarding: endereço em uso | Criar loja com um endereço que já existe | ✅ Mostra "Esse endereço já está em uso." e mantém o que foi digitado | `05-onboarding-slug-taken` |
| 10 | Cardápio vazio | Abrir Cardápio sem produtos | ✅ Estado vazio com botão | `10-menu-empty` |
| 11 | Produto com tamanhos | Marmita de frango P/M/G (R$ 18,00 / 22,00 / 26,50), padrão M, categoria nova "Marmitas" | ✅ | `11`, `12` |
| 13 | Produto de preço único e categoria existente | Suco (categoria nova "Bebidas"), Feijoada (categoria "Marmitas") | ✅ Agrupado por categoria, faixa de preço "R$ 18,00 a R$ 26,50 · P, M, G" | `13-menu-three-products` |
| 14 | Pausar e reativar | Interruptor do produto | ✅ Mostra "Pausado"; produto pausado some da venda | `14-menu-product-paused` |
| 15 | Editar produto | Abrir produto | ✅ Formulário preenchido, botão "Remover do cardápio" | `15-menu-edit-product` |
| 20 | Ajustes | Descrição, Pix (tipo telefone, chave, nome e cidade), prazo 30 dias, entrega R$ 3,00 | ✅ "Loja atualizada." e valores conferidos no banco | `20`, `21` |
| 20b | Ajustes: salvar duas vezes | Trocar tipo Pix, salvar, salvar de novo | ✅ Depois do PR #4 (antes: a tela voltava ao valor antigo e o segundo salvar gravava o valor antigo) | — |
| 30 | Clientes | Lista vazia; cadastrar Dona Maria (WhatsApp, email, desconto 5%, observação) e Seu José (prazo 15 dias) | ✅ | `30`…`33` |
| 40 | Venda rápida | Dona Maria: 2× Marmita M + 1× Suco, observação "Sem cebola" | ✅ Desconto de 5% do cliente aplicado sozinho e entrega padrão R$ 3,00. Total R$ 52,40 = 52,00 − 2,60 + 3,00 | `40`, `41`, `42` |
| 43 | Venda com desconto em R$ | Seu José: 1× Feijoada, desconto R$ 2,00 "Cliente fiel", entrega 0 | ✅ Total R$ 28,00 | `43-sell-discount` |
| 50 | Histórico do mês | Abrir Vendas | ✅ Total R$ 80,40, 2 vendas (cancelada não conta) | `50-sales-month` |
| 51 | Cancelar venda | Cancelar a venda de R$ 11,00 do Seu José | ✅ Pede confirmação; venda fica riscada com "Cancelada" e sai da conta | `51-sales-after-cancel` |
| 06 | Início com vendas | Abrir Início | ✅ Hoje / No mês / A receber, "Quem mais deve", "Últimas vendas" | `06-store-dashboard-with-sales` |
| 34 | Saldo dos clientes | Lista e ficha da cliente | ✅ R$ 52,40 em aberto, "1 venda · prazo 30 dias · desconto 5%" | `34`, `35` |
| 36 | Convite | **Copiar link** na ficha da cliente | ✅ Link `/invite/<token>` copiado | `36-customer-invite-copied` |
| 60 | Cliente sem loja | Logado como cliente, abrir **Minhas compras** | ✅ "Nenhuma loja ainda" | `60`, `61` |
| 62 | Aceitar convite | Abrir o link → **Aceitar convite** | ✅ Vai para Minhas compras com "Quanto devo R$ 52,40" e a compra | `62`, `63` |
| 64 | Convite reutilizado | Abrir o mesmo link de novo | ✅ "Convite inválido ou já usado" | `64-invite-reused` |
| 37 | Selo "Usa o app" | Dona abre Clientes | ✅ Dona Maria com selo "Usa o app" | `37-customers-uses-app` |
| 70 | Super admin | Abrir `/admin` | ✅ Página provisória com "Perfil: super_admin" | `70-admin-home` |
| 71 | Super admin vê loja | Abrir `/s/<loja>` e tentar salvar os ajustes | ✅ Depois do PR #6 (antes: "Página não encontrada"). Abre em somente leitura e bloqueia o salvar; banco sem alteração | `71`, `72` |
| 71 | Super admin vê loja | Abrir `/s/<loja>` e tentar salvar os ajustes | ✅ Depois do PR #6 (antes: "Página não encontrada"). Abre em somente leitura e bloqueia o salvar; banco sem alteração | `71`, `72` |
| — | Permissões | Cliente em `/admin` → início; cliente em `/s/<loja>` → onboarding; dona em `/admin` → início | ✅ | — |
| — | Largura no celular | Medir rolagem horizontal em Início, Vendas e ficha do cliente | ✅ Depois do PR #4 (antes: 486 a 540 px numa tela de 400 px) | — |

Testes automáticos também passaram: `pnpm check`, `pnpm test:db` (pgTAP, com um teste novo para o bug de criar loja) e `pnpm build`.

## Bugs encontrados e corrigidos (PR #4)

1. **Não dava para criar loja.** A política de leitura de `stores` só liberava membros, e o dono vira membro por um gatilho que roda depois da inserção. Como a API devolve a linha inserida, o banco recusava. A política agora também libera o dono (`owner_user_id`). Migration aplicada no Supabase de dev.
2. **Ajustes voltavam ao valor antigo depois de salvar.** O React 19 reinicia o formulário depois da ação: o tipo de chave Pix aparecia com o valor anterior, e salvar de novo gravava esse valor. No onboarding, um erro apagava telefone, cidade e bairro digitados. Os formulários de onboarding, ajustes e cliente agora mantêm o que foi digitado.
3. **Telas mais largas que o celular** (Início, Vendas, ficha do cliente): o resumo longo da venda empurrava a página para os lados. Corrigido.
4. "1 vendas" passou a "1 venda", e a página de erro 404 agora está em português.

## Observações (não corrigidas, para decidir)

- O botão de lançar usa o primeiro nome do cliente: "Lançar para **Seu**" (Seu José) ou "Lançar para **Dona**" (Dona Maria). Sugestão: usar o nome inteiro, cortado se for longo.
- Quem já aceitou o convite e abre o link de novo vê "Convite inválido ou já usado", sem botão para ir a Minhas compras.
- Para o super admin, o papel só muda direto no banco por enquanto. A tela para isso é da fase 5.
- O Clerk dev pede código por email ao entrar de um aparelho novo. Em produção, vale revisar essa opção no painel do Clerk.

## Dados de teste no Supabase de dev

Loja "Marmitas da Tia Ana", com 3 produtos, 2 clientes e 3 vendas (uma cancelada). Os usuários `e2e-*` ficam no Clerk dev para os próximos testes.
