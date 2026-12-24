# Security Specification — Aniversários WhatsApp

## Data Invariants
1. **Isolamento total de PII**: Telefones, endereços e datas de nascimento ficam sob `/users/{userId}/...`, acessíveis apenas pelo próprio usuário autenticado com e-mail verificado (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Integridade de identidade**: `ownerId` deve sempre corresponder exatamente a `request.auth.uid` e ao segmento `{userId}` do caminho. `ownerId` e `createdAt` são imutáveis após a criação.
3. **Validação estrita de chaves e limites**: `hasAll` + `hasOnly` em `create`, `affectedKeys().hasOnly(...)` em `update`, limites de tamanho em todas as strings e arrays (`roles.size() <= 10`, `departments.size() <= 10`, `leadDays.size() <= 6`).
4. **Timestamps do servidor**: `createdAt` e `updatedAt` exigem `request.time`.
5. **Logs append-only**: Registros em `reminderLogs` não permitem `update` (histórico imutável); apenas `create` e `delete` pelo proprietário.

## Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: Usuário B tenta ler `/users/userA/contacts/c1`.
2. **Cross-user write**: Usuário B tenta criar em `/users/userA/contacts/c1` com `ownerId: "userB"`.
3. **Unverified email write**: Usuário com `email_verified: false` tenta criar contato.
4. **Owner spoofing**: Usuário A cria contato em `/users/userA/contacts/c1` com `ownerId: "userB"`.
5. **Shadow field injection**: Payload de contato inclui campo extra `{ isAdmin: true }`.
6. **ID poisoning**: ID do documento com 200 caracteres ou caracteres inválidos (`../../x`).
7. **Array flooding**: `roles` enviado com 50 elementos (> 10).
8. **Type poisoning on update**: Atualiza `birthMonth` para `"Dezembro"` (string em vez de int) ou `20`.
9. **Immutable field tamper**: Atualiza `createdAt` ou `ownerId` em um contato existente.
10. **Client timestamp forgery**: Cria contato com `createdAt` diferente de `request.time`.
11. **Log mutation**: Tenta fazer `update` em um registro existente de `reminderLogs`.
12. **Blanket list scraping**: Usuário B tenta listar `/users/userA/contacts`.
