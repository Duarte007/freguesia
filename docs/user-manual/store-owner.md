# Manual do dono de loja

[← Voltar ao índice](README.md)

## 1. Criar sua loja

Só contas de loja criam lojas. Para ter uma:

- **Conta nova:** na tela inicial, toque em **Crie sua conta de loja** (ou em Entrar > Criar conta). No passo "Falta pouco!", escolha **Tenho uma loja**. Depois de salvar, a tela "Quero vender" abre sozinha.
- **Já tem conta de cliente:** peça ao suporte do Freguesia para liberar a conta de loja (o super admin muda o tipo da conta).

Depois:

1. Na tela inicial, toque em **Minha loja**. Sem loja ainda, a tela "Quero vender" aparece.
2. Preencha o **Nome da loja**. O **Endereço da loja** é criado sozinho a partir do nome, e você pode trocá-lo.
3. Se quiser, preencha o **WhatsApp da loja**, a **Cidade** e o **Bairro**. CPF/CNPJ não é pedido agora.
4. Em **Quem pode ver a loja**, deixe "Só meus clientes" ou escolha "Qualquer pessoa (vitrine)". Dá para mudar depois.
5. Toque em **Criar minha loja**.

| Tela vazia | Preenchida |
|---|---|
| ![Quero vender](../images/phase-1/02-onboarding-empty.png) | ![Formulário preenchido](../images/phase-1/03-onboarding-filled.png) |

Se o endereço já for de outra loja, o app avisa "Esse endereço já está em uso." e mantém o que você digitou. É só trocar o endereço.

![Endereço em uso](../images/phase-1/05-onboarding-slug-taken.png)

Você pode ter mais de uma loja: abra "Quero vender" de novo. Com duas ou mais, **Minha loja** mostra a lista para escolher.

## 2. A tela Início

Logo depois de criar a loja, o Início mostra os três passos para começar: cadastrar produtos, cadastrar clientes e anotar a primeira venda.

![Início da loja nova](../images/phase-1/04-store-dashboard.png)

Com vendas, o Início mostra:

- **Hoje** e **No mês**: total vendido e número de vendas.
- **A receber**: soma do fiado em aberto de todos os clientes.
- **Quem mais deve**: clientes com maior saldo.
- **Últimas vendas**.

![Início com vendas](../images/phase-1/06-store-dashboard-with-sales.png)

A barra de baixo leva a **Início**, **Cardápio**, **Vender** (botão do meio), **Faturas** e **Mais** (Pedidos, Clientes, Vendas, Caixa, Relatórios, Ajustes, Minhas compras e, se você tiver mais de uma loja, Trocar de loja). Toque no nome da loja, no topo, para voltar ao Início; a engrenagem ao lado abre os Ajustes. Telas internas têm o botão **‹ Voltar** no topo, com o nome da tela de onde você veio.

| Topo e Início | Mais |
|---|---|
| ![Início](../images/phase-3/15-nav-dashboard-header.png) | ![Mais](../images/phase-3/10-nav-more.png) |

## 3. Montar o cardápio

1. Abra **Cardápio** e toque em **+ Produto** (ou **Cadastrar primeiro produto**).
2. Se quiser, toque em **Adicionar foto** e escolha uma foto do celular (ou tire na hora). O app diminui a foto antes de enviar, então pode usar a da câmera. Para mudar, toque em **Trocar foto**; para tirar, **Remover foto**.
3. Preencha o **Nome do produto** e, se quiser, a **Descrição**.
4. Em **Categoria**, escolha uma existente ou **+ Nova categoria…** e digite o nome (ex.: Marmitas, Bebidas).
5. Em **Tamanhos e preços**:
   - Produto com um preço só: deixe o tamanho em branco ("Tamanho único") e digite o preço.
   - Produto com tamanhos: digite o primeiro tamanho (P) e toque em **+ Adicionar tamanho** para os outros.
   - Marque **Padrão** no tamanho que mais sai. Ele já vem escolhido na venda.
   - Desmarque **Disponível** num tamanho que acabou.
6. Toque em **Salvar produto**.

A foto aparece no cardápio, na tela **Vender** e na sua vitrine. Produto sem foto mostra um prato desenhado no lugar (na vitrine, para os clientes, fica só o texto).

| Foto no cadastro | Cardápio com fotos | Na vitrine |
|---|---|---|
| ![Foto no cadastro](../images/product-photos/04-edit-photo-preview.png) | ![Cardápio com fotos](../images/product-photos/05-menu-with-photos.png) | ![Vitrine com fotos](../images/product-photos/09-storefront-photos.png) |

| Cadastro com tamanhos | Cardápio montado |
|---|---|
| ![Novo produto](../images/phase-1/11-menu-new-product-filled.png) | ![Cardápio com três produtos](../images/phase-1/13-menu-three-products.png) |

**Pausar um produto** (acabou hoje, por exemplo): use o interruptor ao lado dele. O produto fica "Pausado" e não aparece na venda. Toque de novo para reativar.

**Editar ou remover:** toque no produto. Lá estão os mesmos campos e o botão **Remover do cardápio**. As vendas antigas continuam no histórico.

| Produto pausado | Editar produto |
|---|---|
| ![Produto pausado](../images/phase-1/14-menu-product-paused.png) | ![Editar produto](../images/phase-1/15-menu-edit-product.png) |

## 4. Ajustes da loja

Toque na engrenagem, no topo de qualquer tela (ou em **Mais → Ajustes da loja**).

- **Loja**: nome, descrição (aparece na vitrine), WhatsApp, cidade, bairro e quem pode ver a loja.
- **Pix para receber**: tipo e chave Pix, nome e cidade de quem recebe. Vai na fatura do cliente com QR Code .
- **Padrões das vendas**: prazo para pagar (em dias) e taxa de entrega sugerida em cada venda.
- **Vitrine e pedidos**: quem pode ver a loja (qualquer pessoa na vitrine ou só clientes convidados), **Receber pedidos pelo app**, o que você vende, a cor da loja e o horário de funcionamento (a vitrine mostra "Aberta agora" ou "Fechada").
- **Comprovantes**: **Confirmar sozinho quando tudo bater** (desligado). Veja [Conferência automática](#conferência-automática-dos-comprovantes).
- **Cobrança**: **Lembrar o cliente de pagar** (ligado) e **Fechar o mês sozinho** (desligado). Veja [Cobrança automática](#cobrança-automática).

Toque em **Salvar ajustes**. A mensagem "Loja atualizada." confirma.

![Ajustes salvos](../images/phase-1/21-settings-saved.png)

![Vitrine e pedidos](../images/phase-4/01-settings-storefront.png)

## 5. Clientes

1. Abra **Mais → Clientes** (ou **Ver clientes** no Início) e toque em **+ Cliente**.
2. Preencha o **Nome** como você chama a pessoa (ex.: "Dona Maria (vizinha)").
3. Opcional: **WhatsApp**, **Email**, **Prazo para pagar** (vazio usa o da loja), **Desconto padrão (%)** e **Observações** (ex.: endereço de entrega).
4. Toque em **Cadastrar cliente**.

| Cadastro | Lista com saldo |
|---|---|
| ![Novo cliente](../images/phase-1/31-customers-new-filled.png) | ![Lista de clientes](../images/phase-1/34-customers-with-balance.png) |

A lista mostra ao lado de cada nome o fiado ainda não faturado. Use a busca para achar por nome ou telefone.

Na **ficha do cliente** você vê o valor em aberto, quantas vendas, prazo e desconto, o histórico por mês e os botões:

- **+ Venda**: abre a venda já com esse cliente.
- **WhatsApp**: abre a conversa com ele.
- **Editar** (no topo) e **Remover cliente** (o histórico continua guardado).

![Ficha do cliente](../images/phase-1/35-customer-detail-history.png)

### Convidar o cliente para o app

Na ficha, em **Convidar para o app**:

- **Copiar link** e mande por onde quiser, ou
- **Enviar no WhatsApp**, que já abre a mensagem pronta.

O link vale uma vez. Quando o cliente aceita, ele aparece com o selo **Usa o app** na lista.

| Link copiado | Cliente usando o app |
|---|---|
| ![Convite copiado](../images/phase-1/36-customer-invite-copied.png) | ![Selo Usa o app](../images/phase-1/37-customers-uses-app.png) |

## 6. Lançar uma venda

1. Toque em **Vender** (botão do meio).
2. Escolha o **Cliente**. Se ele não existe, toque em **+ Novo**: depois de cadastrar, você volta para a venda.
3. Toque em **+** em cada produto/tamanho que ele levou. Use **−** para tirar.
4. Abra **Desconto, entrega e observação** se precisar:
   - **Desconto** em R$ ou em %. O desconto padrão do cliente já vem preenchido. O **Motivo** aparece no histórico.
   - **Taxa de entrega**: vem a da loja. Coloque 0 se o cliente buscou.
   - **Observação** (ex.: sem cebola).
5. Confira o total na barra de baixo (subtotal, desconto e entrega) e toque em **Lançar para …**.

A mensagem "Venda registrada." confirma, e a tela fica pronta para a próxima venda.

| Venda preenchida | Venda registrada |
|---|---|
| ![Venda preenchida](../images/phase-1/41-sell-filled.png) | ![Venda registrada](../images/phase-1/42-sell-after-submit.png) |

Exemplo com desconto em reais e sem entrega:

![Venda com desconto](../images/phase-1/43-sell-discount.png)

Os preços vêm do cardápio no momento da venda. Mudar o preço depois não altera vendas já lançadas.

## 7. Histórico de vendas e cancelamento

Abra **Vendas**. A tela mostra o **Total do mês**, o número de vendas e a lista por dia. Use **‹** e **›** para ver outros meses.

Para cancelar uma venda lançada por engano, toque em **Cancelar venda** e confirme. Ela fica riscada com o selo "Cancelada", sai da conta do cliente e não entra no total do mês.

| Vendas do mês | Depois de cancelar |
|---|---|
| ![Vendas](../images/phase-1/50-sales-month.png) | ![Venda cancelada](../images/phase-1/51-sales-after-cancel.png) |

## 8. Faturas

No fim do mês (ou quando quiser), você junta as vendas em aberto de cada cliente numa **fatura**. O cliente vê a fatura no app, com Pix para pagar.

A barra de baixo tem **Início · Cardápio · Vender · Faturas · Mais**. Clientes, Vendas, Caixa e Ajustes ficam em **Mais** (e os clientes também no atalho **Ver clientes** do Início).

![Mais](../images/phase-2/13-more.png)

### Fechar o mês de todo mundo

1. Abra **Faturas**.
2. Em **Fechar o mês**, escolha o mês e toque em **Emitir faturas** e confirme.
3. Sai uma fatura para cada cliente com vendas em aberto até o fim desse mês. O vencimento segue o prazo de cada cliente (ou o da loja).

| Faturas | Mês fechado |
|---|---|
| ![Faturas](../images/phase-2/01-invoices-empty.png) | ![Mês fechado](../images/phase-2/04-close-month-done.png) |

### Cobrança automática

Em **Ajustes da loja → Cobrança**:

- **Lembrar o cliente de pagar** (ligado em lojas novas; lojas criadas antes de 05/12/2026 começam desligadas e a dona liga se quiser): o app avisa o cliente por email e no celular **3 dias antes do vencimento** e, se a fatura vencer sem pagamento, **uma vez por semana** até pagar. A fatura vencida aparece como **Vencida**. Quem já pagou tudo não recebe lembrete.
- **Fechar o mês sozinho** (desligado): no **dia 1º, por volta das 8h**, o app fecha as faturas do mês anterior de todos os clientes com vendas em aberto e avisa cada um. Se algo impedir no dia 1º, ele tenta de novo nos dias seguintes (até o dia 7), sem fechar duas vezes. Funciona mesmo com a loja suspensa. Se preferir conferir antes, deixe desligado e feche em **Faturas** quando quiser.

![Cobrança](../images/phase-5/12-owner-billing-settings.png)

### Fechar a fatura de um cliente

Na ficha do cliente, abra **Fechar fatura deste cliente**. Você pode dar um **Desconto** ou um **Acréscimo** (com motivo) e mudar o **Vencimento**. Em branco, vale o prazo do cliente.

| Fechar fatura | Fatura emitida |
|---|---|
| ![Fechar fatura](../images/phase-2/02-customer-close-invoice.png) | ![Fatura](../images/phase-2/03-owner-invoice-detail.png) |

Na fatura, **Enviar no WhatsApp** abre uma mensagem pronta com o valor, o vencimento e o link para o cliente pagar.

Os filtros da lista são **A receber**, **A confirmar**, **Pagas** e **Todas**. A ficha do cliente também mostra as faturas dele.

### Confirmar o pagamento do cliente

Quando o cliente informa um pagamento, aparece o aviso **"1 pagamento informado aguarda sua confirmação"** em Faturas. O filtro **A confirmar** é a sua fila: mostra cada pagamento, do mais antigo para o mais novo, com o parecer da conferência automática.

1. Abra o pagamento na fila (ou a fatura) e veja a **Conferência automática** e o **Ver comprovante**.
2. Na dúvida, confira no seu banco se o dinheiro caiu.
3. Toque em **Confirmar pagamento**. Se não caiu, toque em **Recusar…**, escreva o motivo (o cliente vê) e **Recusar pagamento**. A confirmação aparece no topo da fatura.

![Pagamento confirmado](../images/fixes/03-owner-flash.png)

| Fila | Conferir | Paga |
|---|---|---|
| ![A confirmar](../images/phase-3/03-review-queue.png) | ![Conferir](../images/phase-3/04-owner-check-approve.png) | ![Paga](../images/phase-2/10-owner-invoice-paid.png) |

| Recusar | Depois de recusar |
|---|---|
| ![Recusar](../images/phase-2/20-owner-reject-form.png) | ![Recusado](../images/phase-2/21-owner-after-reject.png) |

### Conferência automática dos comprovantes

Todo comprovante é conferido sozinho, segundos depois do envio. O app lê o valor, a data, quem recebeu, a chave Pix e o código da transação e passa por sete conferências. Cada uma tem uma bolinha:

- 🟢 **verde**: passou.
- 🟡 **amarela**: vale olhar com atenção (data diferente da informada, recebedor que não parece a loja, leitura incerta).
- 🔴 **vermelha**: problema sério (valor diferente, data no futuro, comprovante repetido).
- ⚪ **cinza**: não deu para verificar (por exemplo, não deu para ler a data).

O parecer aparece no topo: **Tudo confere**, **Conferir com atenção** ou **Sugerimos recusar**. Um comprovante que já foi usado em outro pagamento da loja (mesmo arquivo ou mesmo código de transação) é **sempre** marcado para recusar. A decisão continua sendo sua.

PDF baixado do app do banco é lido na hora. Foto ou print precisam da leitura por imagem; sem ela, o app pede para você conferir com atenção.

| Foto e repetido | Ajuste "Confirmar sozinho" |
|---|---|
| ![Conferir com atenção e Sugerimos recusar](../images/phase-3/05-owner-check-image-and-duplicate.png) | ![Confirmar sozinho](../images/phase-3/06-settings-auto-confirm.png) |

**Confirmar sozinho (opcional):** em **Ajustes → Comprovantes**, ligue **Confirmar sozinho quando tudo bater**. Aí pagamentos com parecer **Tudo confere** entram como confirmados sem você tocar em nada ("confirmado sozinho" no histórico); os outros continuam na sua fila. Comprovante não é prova absoluta: se ligar, confira o extrato de vez em quando.

![Paga sozinha](../images/phase-3/07-owner-invoice-paid-auto.png)

Se você lança um pagamento com comprovante, ele também é conferido, só como aviso (por exemplo, para avisar que o comprovante é repetido).

### Registrar um pagamento sem comprovante

Recebeu em dinheiro ou o cliente não usa o app? Na fatura, preencha **Registrar pagamento** (valor, data, forma, observação e, se quiser, o comprovante). Já entra como confirmado. Pagamento menor que o total deixa a fatura **Pago em parte**.

![Pago em parte](../images/phase-2/11-owner-partial-payment.png)

### Cancelar uma fatura

Só dá para cancelar fatura sem pagamento confirmado. Abra **Cancelar fatura**, escreva o motivo e confirme. As vendas voltam para a conta do cliente.

![Fatura cancelada](../images/phase-2/23-owner-invoice-cancelled.png)

## 9. Caixa

Em **Mais → Caixa** você vê o dinheiro do mês: **Entradas**, **Saídas** e **Resultado**. Use **←** e **→** para trocar de mês.

- Cada pagamento de fatura confirmado entra sozinho (marcado como "automático").
- Para lançar uma despesa, escolha **Despesa**, a categoria (ingredientes, embalagens, gás, entrega ou outra), o valor e a data, e toque em **Salvar lançamento**. Use **Entrada** para uma venda à vista ou outra entrada.
- **Apagar** remove um lançamento feito à mão. Os automáticos não podem ser apagados.

![Caixa](../images/phase-2/12-cash.png)

O **Início** agora mostra em **A receber** o fiado ainda não faturado mais o que falta pagar das faturas.

![Início](../images/phase-2/14-dashboard.png)

## 10. Relatórios e planilhas

Em **Mais → Relatórios** você vê como foi o mês. Use **←** e **→** para trocar de mês.

- **Vendido (fiado e app)**: soma das vendas confirmadas no mês e quantas foram.
- **Entrou no caixa**, **Saiu do caixa** e **Resultado do caixa** (entrou menos saiu), igual à tela Caixa.
- **A receber agora**: quanto as faturas em aberto ainda devem e quanto disso já venceu. Toque para abrir Faturas.
- **Entradas e saídas**: gráfico dos últimos 6 meses (azul = entrou, laranja = saiu). Toque numa barra para ver os valores do mês. A tabela logo abaixo tem os mesmos números, mais o vendido de cada mês.
- **Mais vendidos no mês**: os 5 produtos que mais renderam, com a quantidade (valor dos itens antes de descontos e entrega, por isso pode somar mais que o vendido).

| Relatórios | Valores de um mês |
|---|---|
| ![Relatórios](../images/phase-5/13-owner-reports.png) | ![Valores do mês](../images/phase-5/14-owner-reports-tooltip.png) |

**Baixar planilhas:** no fim da tela, toque em **Vendas**, **Faturas** ou **Caixa** para baixar o arquivo CSV do mês escolhido. Ele abre no Excel, no Google Planilhas ou no Numbers, com acentos e valores em reais (ex.: `52,40`). Bom para guardar ou mandar para o contador.

- **Vendas**: uma linha por venda (data, hora, cliente, se foi pela loja ou pelo app, situação, itens, subtotal, desconto, entrega, total, se já entrou em fatura e observação).
- **Faturas**: faturas do mês (número, cliente, situação, emissão, vencimento, valores, quanto foi pago e quanto falta).
- **Caixa**: cada entrada e despesa, com saída em valor negativo.

## 11. Pedidos pelo app

Com **Receber pedidos pelo app** ligado, o cliente monta o pedido no seu cardápio (pela vitrine ou pelo link **Mais → Ver minha página**). Os preços, o desconto do cliente e a taxa de entrega vêm dos seus cadastros.

Quando chega pedido, o **Início** mostra "pedido pelo app esperando você" e você recebe email e aviso no celular. Toque em **Ver** (ou **Mais → Pedidos do app**):

- **Aceitar pedido**: vira uma venda e entra na fatura do mês do cliente.
- **Ajustar valores**: muda a entrega e o desconto antes de aceitar.
- **Recusar…**: escreva o motivo (o cliente vê). Pedido recusado não entra nas vendas.

| Aviso no Início | Fila | Ajustar valores |
|---|---|---|
| ![Início](../images/phase-4/11-owner-dashboard-pending.png) | ![Fila](../images/phase-4/12-owner-orders-queue.png) | ![Ajustar](../images/phase-4/13-owner-adjust.png) |

## 12. Avisos no celular

Em **Mais → Avisos no celular**, ligue **Avisos neste aparelho** para ser avisada de pedido novo e de pagamento informado, mesmo com o app fechado. Instale o app na tela inicial (no iPhone é obrigatório para os avisos funcionarem). Veja os passos no [manual do cliente](customer.md#7-avisos-no-celular-e-instalar-o-app).

![Avisos no celular](../images/phase-4/21-owner-account.png)

## 13. Usar o app em inglês

A loja inteira funciona em inglês: abra **Mais → Avisos no celular** (é a tela Conta) e escolha em **Idioma**, ou use o botão **EN** da tela inicial. Cada pessoa recebe emails e avisos no idioma dela: se você usa inglês e o cliente usa português, o aviso de pagamento chega para você em inglês e a fatura chega para o cliente em português. As mensagens de WhatsApp que o app monta (cobrança, convite) saem no idioma em que você está usando o app.

| Início em inglês | Venda em inglês |
|---|---|
| ![Início da loja em inglês](../images/i18n/11-owner-home-en.png) | ![Venda rápida em inglês](../images/i18n/13-quick-sale-en.png) |

## Perguntas frequentes

**Apareceu "Esta loja está suspensa".** O suporte do Freguesia suspendeu a loja; o motivo aparece no aviso. Enquanto isso, a loja sai da vitrine e não registra vendas nem pedidos novos, mas você continua fechando faturas, confirmando pagamentos e usando o caixa. Fale com o suporte para resolver.

**O gráfico está vazio.** Ele mostra o caixa. Pagamentos de faturas confirmados entram sozinhos; despesas e vendas à vista você lança em **Mais → Caixa**.

**Por que o "Vendido" é diferente do "Entrou"?** Vendido é o fiado do mês; Entrou é o dinheiro que chegou de fato (pagamentos de faturas e entradas lançadas). O fiado de um mês costuma ser pago no mês seguinte.

**Não quero pedidos pelo app.** Desligue **Receber pedidos pelo app** em Ajustes. A loja continua na vitrine, só com o cardápio.

**O cliente precisa ter o app?** Não. Você anota tudo pela loja. O convite é para ele acompanhar sozinho.

**Errei o preço de uma venda.** Cancele a venda e lance de novo.

**Errei uma fatura.** Se ela ainda não tem pagamento, abra a fatura e use **Cancelar fatura**. As vendas voltam para a conta do cliente e você fecha de novo.

**Por que não consigo cancelar uma venda?** Vendas que já entraram numa fatura mostram o selo "Faturada" e não podem ser canceladas. Cancele a fatura primeiro.

**A conferência automática pode errar?** Pode. Ela pega erros comuns e comprovante repetido, mas um comprovante pode ser editado. Por isso o padrão é você confirmar; e, na dúvida, confira no banco.

**O cliente recebe email?** Sim, se tiver email no cadastro (ou na conta do app) e o aviso por email ligado: quando a fatura é emitida, perto do vencimento e enquanto estiver vencida (se **Lembrar o cliente de pagar** estiver ligado), quando você recusa um pagamento e quando a fatura é quitada. Você recebe email quando um cliente informa pagamento.
