# Especificação de Segurança — Menuê (ProboHub Protótipo Aberto)

## 1. Invariantes de Dados
1. **Sem Enumeração de Contas**: `accounts` proíbe `list` (`allow list: if false`), permitindo apenas lookup exato (`get`) por chave determinística e validando hash SHA-256 de 64 caracteres hexadecimais.
2. **Integridade de Esquema e Chaves Estritas**: Toda criação e atualização exige `isValid[Entity](incoming())` com `hasAll(...)` + `hasOnly(...)` e limites de tamanho em todas as strings e arrays.
3. **Bloqueio de Estado Terminal**: Pedidos com status `pago` ou `cancelado`, chamados de garçom `atendido` e reservas `cancelada` não aceitam mutações subsequentes.
4. **Imutabilidade Temporal e de Origem**: Campos `createdAt`, `orderCode`, `accountId` e `tableNumber` são imutáveis após criação; carimbos `createdAt`/`updatedAt`/`resolvedAt` devem corresponder a `request.time`.
5. **Proteção contra ID Poisoning**: Todos os documentos acessados por ID exigem `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, máximo 128 caracteres).
6. **Registros Financeiros Imutáveis**: `revenueRecords` não aceitam `update` nem `delete`.

## 2. Dirty Dozen — 12 Payloads Adversariais Rejeitados
1. **Shadow Field em `accounts`**: incluir `isSuperAdmin: true` na criação -> rejeitado por `hasOnly`.
2. **Listagem em Massa de `accounts`**: `getDocs(collection(db, 'accounts'))` -> rejeitado por `allow list: if false`.
3. **PIN Hash Inválido**: enviar `pinHash: "1234"` em texto claro -> rejeitado por regex `^[a-f0-9]{64}$`.
4. **ID Poisoning**: criar documento com ID de 300 caracteres ou caracteres especiais `../admin` -> rejeitado por `isValidId()`.
5. **Timestamp Falsificado**: enviar `createdAt` no passado/futuro diferente de `request.time` -> rejeitado por `incoming().createdAt == request.time`.
6. **Shadow Field em `menuItems`**: adicionar campo `discountOverride: 99` -> rejeitado por `hasOnly`.
7. **Preço Negativo ou Extremo em `menuItems`**: `price: -50` ou `price: 999999` -> rejeitado por `price > 0 && price <= 10000`.
8. **Salto de Estado Inicial em `orders`**: criar pedido já com `status: "pago"` -> rejeitado por `incoming().status == 'recebido'`.
9. **Mutação Pós-Terminal em `orders`**: alterar `total` ou `status` de pedido já `pago` -> rejeitado por terminal lock.
10. **Adulteração de `accountId` em `orders`**: trocar `accountId` durante update -> rejeitado por imutabilidade e `affectedKeys().hasOnly`.
11. **Array Não Limitado em `orders.items`**: enviar lista com 50 itens -> rejeitado por `items.size() >= 1 && items.size() <= 30`.
12. **Exclusão de Histórico Financeiro**: `deleteDoc` em `revenueRecords/{id}` -> rejeitado por `allow update, delete: if false`.
