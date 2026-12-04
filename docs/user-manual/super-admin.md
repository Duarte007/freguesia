# Manual do super admin

[← Voltar ao índice](README.md)

O super admin cuida da plataforma: usuários, papéis e lojas. Na fase 1, quase tudo isso ainda é feito fora do app. O painel completo (métricas, usuários, troca de papel e impersonation) chega na fase 5.

## Como uma conta vira super admin

O papel fica no banco de dados, que é a fonte da verdade. Hoje, só alguém com acesso ao Supabase pode mudar: na tabela `public.users`, troque `platform_role` para `super_admin`. No próximo acesso, o app copia o papel para o Clerk sozinho.

Os papéis são:

| Papel | Como chega lá | O que acessa |
|---|---|---|
| `customer` | Toda conta nova | Minhas compras e convites |
| `store_owner` | Sozinho, ao criar a primeira loja | Tudo do cliente + as suas lojas |
| `super_admin` | Definido no banco | Tudo, mais `/admin` |

## A página do admin

Abra `/admin` (ou toque em **Painel do admin** na tela inicial). A página lista as lojas, das mais novas para as mais antigas (até 200). Clientes e donos que tentam abrir essa página voltam para o início.

![Página do super admin](../images/phase-3/13-nav-admin-stores.png)

## Ver uma loja (somente leitura)

O super admin pode abrir qualquer loja pela lista do `/admin` (ou pelo endereço `/s/<id da loja>`) para dar suporte. **Sair da loja**, no topo, volta para o painel. O topo mostra **Visão do admin · somente leitura**: dá para navegar por Início, Clientes, Faturas (com os comprovantes e a conferência automática), Caixa, Vendas, Cardápio e Ajustes, mas os botões e campos ficam desativados e nada pode ser salvo.

| Loja vista pelo admin | Alteração bloqueada |
|---|---|
| ![Visão do admin](../images/phase-1/71-admin-sees-store.png) | ![Alteração bloqueada](../images/phase-1/72-admin-write-blocked.png) |

## Limitações conhecidas

- Ainda não há tela para trocar o papel de um usuário nem para suspender uma loja (fase 5).
