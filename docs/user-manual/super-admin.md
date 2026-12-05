# Manual do super admin

[← Voltar ao índice](README.md)

O super admin cuida da plataforma: números gerais, usuários, papéis e lojas. Tudo fica no **Painel do admin** (`/admin`), e cada ação fica registrada no histórico.

## Como uma conta vira super admin

O primeiro super admin é definido direto no banco: na tabela `public.users`, troque `platform_role` para `super_admin`. Depois disso, um super admin pode promover outra pessoa pela tela **Usuários** (veja abaixo). O banco é a fonte da verdade, e o app copia o papel para o Clerk sozinho.

| Papel | Como chega lá | O que acessa |
|---|---|---|
| `customer` | Toda conta nova | Vitrine, pedidos, compras e convites |
| `store_owner` | Sozinho, ao criar a primeira loja (ou pelo admin) | Tudo do cliente + as suas lojas |
| `super_admin` | Pelo banco ou por outro super admin | Tudo, mais `/admin` |

## Visão geral

A primeira aba mostra os números da plataforma: usuários (e quantos chegaram em 30 dias), donos de loja, lojas ativas e suspensas, vendas e pedidos pelo app nos últimos 30 dias e o fiado ainda em aberto. Embaixo, as últimas ações dos admins.

![Visão geral](../images/phase-5/01-admin-overview.png)

## Lojas: ver, suspender e reativar

Na aba **Lojas**, toque numa loja para ver a dona, como ela aparece na vitrine e o histórico dela.

- **Abrir a loja (só leitura)** mostra tudo o que a dona vê, com os botões desligados. **Sair da loja**, no topo, volta para a ficha da loja.
- **Suspender loja** pede um motivo, que a dona vai ler. A loja sai da vitrine e não registra vendas nem pedidos novos, o cardápio fica travado e não entram clientes novos. Faturas, pagamentos e caixa continuam funcionando, para as dívidas antigas poderem ser pagas.
- **Reativar loja** desfaz tudo na hora.

| Lojas | Loja suspensa | O que a dona vê |
|---|---|---|
| ![Lojas](../images/phase-5/02-admin-stores.png) | ![Suspensa](../images/phase-5/04-admin-store-suspended.png) | ![Dona](../images/phase-5/05-owner-suspended-banner.png) |

## Usuários: mudar o papel

Na aba **Usuários**, busque por nome ou email (a busca ignora acento). Na ficha da pessoa:

- **Papel na plataforma**: escolha Cliente, Dono de loja ou Super admin, escreva um motivo (opcional) e toque em **Salvar papel**. A pessoa vê a mudança no próximo acesso.
- Quem ainda tem loja (mesmo suspensa) continua como dono enquanto ela existir. Também não dá para mudar o seu próprio papel.

| Busca | Ficha | Mudança bloqueada |
|---|---|---|
| ![Busca](../images/phase-5/06-admin-users-search.png) | ![Ficha](../images/phase-5/07-admin-user-detail.png) | ![Bloqueado](../images/phase-5/08-admin-role-blocked.png) |

## Ver o app como outra pessoa (suporte)

Na ficha de um cliente ou dono, **Ver o app como…** abre o app exatamente como a pessoa vê, por até 30 minutos. Uma faixa amarela fica no topo o tempo todo e nada pode ser alterado nesse modo. Para voltar, toque em **Sair** na faixa e entre de novo com a sua conta.

Cada entrada fica no histórico. O plano gratuito do Clerk permite **5 por mês**; para mais, é preciso o complemento pago do Clerk.

![Vendo como cliente](../images/phase-5/11-impersonation-banner.png)

## Idioma

O painel também funciona em inglês. Troque em **Conta → Idioma** ou pelo botão **EN** da tela inicial.

![Painel do admin em inglês](../images/i18n/16-admin-en.png)

## Histórico

A aba **Histórico** lista as últimas 100 ações de todos os super admins: quem fez, o quê, em quem, o motivo e quando. Ninguém consegue apagar ou editar esse histórico pelo app.

![Histórico](../images/phase-5/09-admin-audit.png)
