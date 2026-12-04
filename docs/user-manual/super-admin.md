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

Abra `/admin`. Por enquanto ela só confirma o perfil ("Perfil: super_admin"). Clientes e donos que tentam abrir essa página voltam para o início.

![Página do super admin](../images/phase-1/70-admin-home.png)

## Ver uma loja (somente leitura)

O super admin pode abrir qualquer loja pelo endereço `/s/<id da loja>` para dar suporte. O topo mostra **Visão do admin · somente leitura**: dá para navegar por Início, Vendas, Clientes, Cardápio e Ajustes, mas nada pode ser salvo. Se tentar, o app avisa "Modo de visualização do admin: alterações não são permitidas.".

| Loja vista pelo admin | Alteração bloqueada |
|---|---|
| ![Visão do admin](../images/phase-1/71-admin-sees-store.png) | ![Alteração bloqueada](../images/phase-1/72-admin-write-blocked.png) |

## Limitações conhecidas

- Ainda não há lista de lojas no `/admin`: é preciso saber o id da loja.
- Ainda não há tela para trocar o papel de um usuário nem para suspender uma loja (fase 5).
