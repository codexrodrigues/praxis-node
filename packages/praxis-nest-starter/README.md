# @praxis/nest-starter — Starter de CRUDs para NestJS

Facilita o uso do Praxis no Nest: injeta schemas/x-ui, ETag, grupos OpenAPI e registra CRUDs completos com um único helper.

## Instalação (workspace)

```ts
// app.module.ts
import { PraxisNestStarterModule } from '@praxis/nest-starter';

@Module({
  imports: [
    PraxisNestStarterModule.forRoot({
      strongEtag: true,
      schemasRoute: process.env.PRAXIS_SCHEMAS_ROUTE,
      apiPrefix: process.env.PRAXIS_API_PREFIX,
      hateoasDefault: 'paged', // 'off' | 'paged' | 'full'
    }),
    // ... seus módulos de recurso
  ],
})
export class AppModule {}
```

## Recurso em 1 chamada

```ts
// employees.module.ts
import { Module } from '@nestjs/common';
import { createCrudResource, drizzleAdapter } from '@praxis/nest-starter';
import { getFilterableMetadata } from '@praxis/nest-preset';

@Module({
  imports: [
    createCrudResource({
      resourcePath: '/employees',
      dto: EmployeeDTO,
      filterDto: EmployeeFilterDTO,
      idField: 'id',
      labelField: 'fullName',
      adapter: drizzleAdapter({ db, table, idColumn, toDto, joins, columns, filterMeta: getFilterableMetadata(EmployeeFilterDTO) }),
    }),
  ],
})
export class EmployeesModule {}
```

## O que o starter faz
- Configura `@praxis/nest-preset` (ETag, `/schemas/filtered`, grupos) via `forRoot`.
- Registra CRUDs dinâmicos (`@praxis/crud`): `/all`, `/by-ids`, `/filter`, `/filter/cursor`, `/locate`, `options/*`.
- HATEOAS `_links` + envelope `{ data: ... }` no modo Java.
- Fallback de sort por `@DefaultSort` quando `sort` não é informado.
- Registra bindings do `/schemas/filtered` para request/response automaticamente.
- Autowire de selects: quando `controlType` é `select` e o nome do campo termina em `Id` e existir rota `/[plural]/options/filter`, preenche `x-ui.endpoint` automaticamente (não sobrescreve se já definido).
- ETag normalize por padrão (`PRAXIS_ETAG_NORMALIZE_PATH=true`), pode ser desativado via `etagNormalizePath:false`.
- `hateoasDefault` global: aplica HATEOAS em respostas paginadas de forma consistente; pode ser sobrescrito por recurso (`hateoas` em createCrudResource).

## Protótipo de autodetecção (Drizzle)
- `relationHints`: informe apenas `{ prefix: { table, on } }` para o adapter gerar automáticamente os `joins` quando o `FilterDTO` usar `relation: 'prefix.campo'`.
- `auto.addBaseColumnsFromTable`: quando `true`, mapeia colunas do `table` base automaticamente se não estiverem em `columns`.
- Ainda é recomendável declarar `columns` para chaves com nomes diferentes no DTO (ex.: `fullName` → `nomeCompleto`).

## Selects (options) — valueField/displayField

- Os endpoints `/{resource}/options/*` retornam, por padrão, `OptionDTO { id, label }`.
- O front (praxis-ui-workspace) mapeia esse padrão automaticamente. Logo, em campos select, NÃO é necessário configurar `valueField`/`displayField` quando usar `endpoint: '/{resource}/options/filter'`.
- Use `valueField`/`displayField` somente quando o endpoint ou as `options` inline tiverem chaves diferentes de `{ id, label }`.
- Dica: o `label` é resolvido no backend via `labelField` em `createCrudResource` (ou heurística por `name/descricao/title/fullName/...`).

## CLI (scaffold rápido)

```bash
# Gera DTO/Filter/Module de um recurso CRUD usando drizzleAdapter
npx praxis-nest-starter gen:resource \
  --cwd node/examples/praxis-node-seed-app \
  --resource roles \
  --class Role \
  --resourcePath /roles \
  --table cargos \
  --idColumn id
```

Após gerar, edite o módulo para adicionar `relationHints` (joins automáticos) quando precisar filtrar/ordenar via relações:

```ts
relationHints: {
  department: { table: departamentos, on: eq(funcionarios.departamentoId, departamentos.id) },
}
```
