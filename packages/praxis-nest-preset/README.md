# @praxis/nest-preset — Guia Rápido

Utilitários e controladores auxiliares para expor e filtrar schemas OpenAPI (x-ui) e padronizar headers/ETag em apps NestJS.

## Recursos
- Schemas filtrados: `GET /schemas/filtered?path=...&operation=get|post&schemaType=response|request`
- ETag forte + X-Schema-Hash com cache condicional (304 via If-None-Match)
- Prefixo de API opcional (para paridade com Spring)
- Registro de grupos OpenAPI por padrões (além da descoberta automática)
- Validações inline por campo (paridade Java): regras de validação (required, minLength, maxLength, pattern, min, max) são mescladas em `properties.<campo>['x-ui']`
- Mensagens padrão por campo (pt-BR): `requiredMessage`, `minLengthMessage`, `maxLengthMessage`, `rangeMessage`, `patternMessage` (e para arquivo: `fileTypeMessage`, `maxLengthMessage` quando `maxFileSize`)
 - Inferência automática (paridade Java): `name` (nome do campo), `label` (título ou nome humanizado), `placeholder` (título), `helpText` (description), `defaultValue` (example), `readOnly` (readOnly), `options` (de `enum`/`items.enum`), `numericFormat` (`percent`)

## Flags e opções
- `PRAXIS_SCHEMAS_ROUTE`: rota do controller de schemas (default: `/schemas/filtered`)
- `PRAXIS_API_PREFIX`: prefixo de API (ex.: `/api`)
- `PRAXIS_ETAG_NORMALIZE_PATH`: quando `true`, normaliza o path (sem prefixo) para a chave de hash/ETag

Via código (bootstrap):
```ts
import { PraxisPresetModule, applyGlobalPrefix } from '@praxis/nest-preset';

// Em AppModule
@Module({
  imports: [
    PraxisPresetModule.forRoot({
      strongEtag: true,
      schemasRoute: '/schemas/filtered',
      apiPrefix: '/api',
      openApiGroups: [
        { name: 'default', patterns: ['/api/**'] },
      ],
    }),
  ],
})
export class AppModule {}

// No main.ts
const app = await NestFactory.create(AppModule);
applyGlobalPrefix(app, '/api'); // opcional; também seta PRAXIS_API_PREFIX
```

## Exemplos rápidos
- Prefixo + schemas/filtered (com e sem prefixo no path do query param):
```bash
# Sem normalização (default): ETag pode variar entre prefixado e não prefixado
curl -i "http://localhost:3000/schemas/filtered?path=/employees/all&operation=get&schemaType=response"
curl -i "http://localhost:3000/schemas/filtered?path=/api/employees/all&operation=get&schemaType=response"

# Com normalização: ETag/X-Schema-Hash idênticos
PRAXIS_ETAG_NORMALIZE_PATH=true \
PRAXIS_API_PREFIX=/api \
curl -i "http://localhost:3000/schemas/filtered?path=/api/employees/all&operation=get&schemaType=response"
```

- Cache condicional (304):
```bash
ET=$(curl -si "http://localhost:3000/schemas/filtered?path=/employees/all&operation=get&schemaType=response" | awk -F': ' '/^ETag:/ {print $2}' | tr -d '\r')
curl -i -H "If-None-Match: $ET" "http://localhost:3000/schemas/filtered?path=/employees/all&operation=get&schemaType=response"
```

## Observações
- `openApiGroups` complementa a descoberta automática e deve ser usado quando for necessário nomear grupos por domínio.
- `PRAXIS_ETAG_NORMALIZE_PATH` muda apenas a chave de cache/ETag; o payload permanece igual.
 - Paridade com Java: o preset injetará validações diretamente no `x-ui` de cada propriedade. O bloco agregado `x-ui.validation` foi descontinuado.
- Precedência: valores explícitos definidos via `@UiSchema` vencem, depois a detecção automática; mensagens padrão só são geradas quando inexistentes.
