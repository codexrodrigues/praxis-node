# @praxis/crud — Guia Rápido

Controlador CRUD genérico para NestJS com envelope compatível com Java, opções (id/label), limites seguros e cabeçalho `X-Data-Version`.

## Recursos
- Endpoints: `GET by-ids`, `POST filter`, `POST filter/cursor`, `POST options/filter`, `GET options/by-ids`, `POST locate`
- Alias `GET all`: delega para `filter` com envelope Java + `X-Data-Version`
- Ordenação preservada em `by-ids` e `options/by-ids` (normalização de tipos de ID)
- Hook `datasetVersion` para cabeçalho dinâmico

## Opções
```ts
CrudModule.forFeature<Entity, Dto, ID>({
  resourcePath: '/employees',
  dto: EmployeeDTO,
  idField: 'id',
  labelField: 'fullName',
  compatResponseEnvelope: 'java', // default
  maxPageSize: 200,
  byIdsMax: 200,
  adapter,
  datasetVersion: async () => String(Date.now()), // opcional
});
```

## Exemplos rápidos
- `GET /employees/all` (alias) com envelope Java + header dinâmico:
```bash
curl -i "http://localhost:3000/employees/all"
# X-Data-Version: <valor do datasetVersion ou 1>
# Body: { data: { content, page, size, totalElements } }
```

- `GET /employees/by-ids?ids=3,1,2` — ordem preservada + header:
```bash
curl -i "http://localhost:3000/employees/by-ids?ids=3,1,2"
# X-Data-Version: 1
# Body: [ {id:3,...}, {id:1,...}, {id:2,...} ]
```

- `GET /employees/options/by-ids?ids=3,1,2` — ordem preservada + {id,label}:
```bash
curl -i "http://localhost:3000/employees/options/by-ids?ids=3,1,2"
# Body: [ {id:3,label:'...'}, {id:1,label:'...'}, {id:2,label:'...'} ]
```

## Observações
- O alias `GET all` respeita `maxPageSize`.
- A normalização de tipos permite requisições com IDs como string ou número e mantém a ordem solicitada.
