# Manual do cliente

[← Voltar ao índice](README.md)

Como cliente, você acha lojas na vitrine, faz pedidos pelo app, vê o que comprou fiado em cada loja e quanto deve.

A barra de baixo tem quatro abas: **Explorar** (vitrine), **Pedidos** (o que você pediu pelo app), **Compras** (o que você deve) e **Conta** (avisos).

## 1. Criar sua conta e entrar

Abra o app, toque em **Entrar** e use **Google**, **Apple** ou seu email (em **Registre-se**, se ainda não tem conta). Veja [Entrar no app](README.md#entrar-no-app).

No cadastro o app pede seu **nome**. Logo depois, na tela **Falta pouco!**, confirme o nome e informe seu **telefone com DDD** (a loja usa para falar sobre pedidos e faturas). Quem já tinha conta sem telefone vê essa tela uma vez, no próximo acesso. Para mudar depois, vá em **Conta → Seus dados**.

| Primeiro acesso | Conta → Seus dados |
|---|---|
| ![Falta pouco](../images/fixes/01-welcome.png) | ![Seus dados](../images/fixes/04-account-profile.png) |

Antes de receber um convite, **Minhas compras** fica vazia:

![Minhas compras vazia](../images/phase-1/61-customer-empty.png)

## 2. Aceitar o convite da loja

1. A loja te manda um link (por WhatsApp, por exemplo).
2. Abra o link. Se ainda não entrou, o app pede para entrar primeiro.
3. Confira o nome da loja e como ela te chama, e toque em **Aceitar convite**.

![Convite](../images/phase-1/62-invite-page.png)

O link vale uma vez. Se aparecer "Convite inválido ou já usado", peça um link novo para a loja (ou, se você já aceitou, abra **Minhas compras**).

![Convite já usado](../images/phase-1/64-invite-reused.png)

## 3. Ver suas compras e quanto deve

Em **Minhas compras**:

- **Quanto devo**: soma das faturas em aberto e das compras ainda não faturadas em todas as lojas.
- Para cada loja: o valor em aberto e a lista de compras com data, itens e valor. Compras canceladas pela loja aparecem riscadas.

![Minhas compras](../images/phase-1/63-customer-purchases.png)

Para sair da conta ou mudar seus dados, toque no seu avatar no canto de cima.

## 4. Pagar a fatura

Quando a loja fecha o mês, a fatura aparece em **Minhas compras**, no nome da loja. Você também pode receber o link por WhatsApp ou email.

1. Toque na fatura. Você vê o valor, o vencimento e as compras que entraram.
2. Em **Pague com Pix**, leia o QR Code com o app do seu banco ou toque em **Copiar código Pix** e cole no app do banco (Pix copia e cola). O valor já vem preenchido.
3. Depois de pagar, em **Já pagou? Informe aqui**, confira o valor e a data, toque em **Escolher foto ou PDF** para anexar o comprovante e toque em **Enviar comprovante**. Prefira o PDF que o app do banco gera: a loja confere mais rápido.
4. O aviso **Pagamento informado!** aparece no topo da fatura. A fatura fica como **Pagamento informado** até a loja conferir. Quando a loja confirma, ela fica **Paga**. Algumas lojas confirmam sozinhas quando o comprovante bate certinho.

![Anexar comprovante](../images/phase-3/01-customer-report-pdf.png)

![Aviso no topo da fatura](../images/fixes/02-customer-flash.png)

As datas aparecem sempre como **dd/mm/aaaa**. Digite só os números (o app põe as barras) ou toque no calendário.

| Fatura | Pagamento informado | Paga |
|---|---|---|
| ![Fatura com Pix](../images/phase-2/06-customer-invoice-pix.png) | ![Informado](../images/phase-2/07-customer-reported.png) | ![Paga](../images/phase-2/16-customer-invoice-paid.png) |

**Lembretes:** se a loja usa lembretes, você recebe um aviso (email e celular) 3 dias antes do vencimento e, se a fatura vencer, um por semana até pagar. Depois de pagar tudo, os lembretes param.

Se a loja **recusar** o pagamento, você vê o motivo na fatura e pode mandar outro comprovante.

![Pagamento recusado](../images/phase-2/22-customer-rejected.png)

O **Quanto devo** soma as faturas em aberto e as compras que ainda não entraram numa fatura.

![Minhas compras](../images/phase-2/17-customer-home-after.png)

## 5. Achar lojas na vitrine

Toque em **Explorar** (dá até sem entrar na conta). Busque pelo nome da loja ou do prato; a busca ignora acento e entende erro de digitação ("feijoda" acha "Feijoada"). Use os filtros **Aberta agora** e o tipo de comida. As lojas que você favoritou (coração) aparecem em **Peça de novo**.

| Vitrine | Busca | Página da loja |
|---|---|---|
| ![Vitrine](../images/phase-4/03-explore-visitor.png) | ![Busca](../images/phase-4/04-explore-search-typo.png) | ![Loja](../images/phase-4/06-store-page-visitor.png) |

## 6. Fazer um pedido pelo app

Lojas com o selo **Pedido pelo app** recebem pedidos:

1. Na página da loja, use **+** e **−** em cada produto (cada tamanho tem o seu). O carrinho aparece no rodapé com a quantidade de itens e o total sem a entrega.
2. Toque em **Ver carrinho**. Se ainda não entrou, o app pede para entrar e volta ao carrinho.
3. **Para quando?** já vem com a data de hoje, que quer dizer "o quanto antes"; troque para agendar outro dia. Escreva uma **Observação** se quiser.
4. Toque em **Enviar pedido**. Nada é cobrado agora: quando a loja aceitar, o pedido entra na sua fatura do mês.

| Carrinho | Seu carrinho | Pedido enviado |
|---|---|---|
| ![Carrinho](../images/phase-4/07-store-cart.png) | ![Checkout](../images/phase-4/08-checkout.png) | ![Esperando](../images/phase-4/09-customer-orders-pending.png) |

Em **Pedidos** você acompanha: **Esperando** (pode cancelar), **Aceito** ou **Recusado** (com o motivo). Você recebe aviso por email e no celular quando a loja responder.

![Pedidos respondidos](../images/phase-4/16-customer-orders-answered.png)

## 7. Avisos no celular e instalar o app

Na aba **Conta**:

- **Avisos neste aparelho**: ligue para receber notificação de pedido aceito ou recusado, fatura nova, lembrete de vencimento e pagamento confirmado. O navegador pede permissão; toque em **Permitir**. Ligue em cada aparelho que você usa.
- **E-mails das lojas**: desligue se não quiser receber emails das lojas.

**Instalar:** no Android (Chrome), abra o menu ⋮ e toque em **Instalar app** ou **Adicionar à tela inicial**. No **iPhone**, abra no Safari, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. No iPhone os avisos só funcionam pelo app instalado.

| Conta | No iPhone |
|---|---|
| ![Conta](../images/phase-4/20-account-off.png) | ![iPhone](../images/phase-4/24-account-iphone.png) |

Sem internet, o app mostra "Você está sem internet". Volte quando a conexão voltar e toque em **Tentar de novo**.

## 8. Idioma do app

Em **Conta → Idioma**, escolha **Português** ou **English**. A troca vale na hora, e os emails e avisos da loja passam a chegar no idioma escolhido.

![Conta em inglês com a escolha de idioma](../images/i18n/08-account-en.png)

## Perguntas frequentes

**A loja não aparece na vitrine.** Algumas lojas são só para clientes convidados. Peça o convite à loja.

**Posso mudar o pedido depois de enviar?** Enquanto estiver **Esperando**, cancele e faça outro. Depois de aceito, fale com a loja.

**Posso comprar em mais de uma loja?** Sim. Cada loja manda o próprio convite, e todas aparecem em Minhas compras.

**Uma compra está errada.** Fale com a loja: só ela pode cancelar e lançar de novo.

**Posso mandar o mesmo comprovante duas vezes?** Não: cada comprovante vale para um pagamento só. Comprovante repetido é recusado.

**Como pago?** Pela fatura, com Pix (veja o passo 4). Se a loja não cadastrou chave Pix, combine o pagamento com ela.

**Quero vender também.** Contas de cliente não criam lojas. Peça ao suporte do Freguesia para liberar a conta de loja; depois, na tela inicial, toque em **Minha loja** e siga o [manual do dono](store-owner.md).

**Como volto para a tela inicial?** Em **Explorar**, toque no ícone do Freguesia, ao lado do título.
