Históricos — Quando e como expor (Seed App)

Contexto
- A migração `drizzle/migrations/0001_init.sql` cria as tabelas:
  - `historicos_salariais` — alterações de salário dos funcionários
  - `historicos_cargos` — alterações de cargo dos funcionários
- A função `fn_trg_funcionarios_hist()` é definida nessa migração, porém o gatilho (`CREATE TRIGGER`) não está incluso nesse arquivo — em alguns ambientes ele é criado por uma migração subsequente.

Quando expor via API
- Mesmo sem o gatilho ativo, é útil expor as tabelas como recursos somente-leitura para consultas/auditoria:
  - Telas de detalhe do funcionário (abas “Histórico de Salários” e “Histórico de Cargos”)
  - Relatórios com período e filtros por funcionário/cargo

Como foram expostos no Seed App
- Recursos adicionados:
  - `/salary-history` (historicos_salariais)
  - `/role-history` (historicos_cargos)
- Endpoints disponíveis (padrão Praxis):
  - `/all`, `/by-ids`, `/filter`, `/filter/cursor`, `/locate`, `/options/filter`, `/options/by-ids`
- Ordenação padrão: `startDate` desc (campo `data_inicio`).
- Filtros recomendados (já implementados):
  - Salary History: `employeeId (EQUAL)`, `startDate/endDate (BETWEEN)`, `salary (BETWEEN)`
  - Role History: `employeeId (EQUAL)`, `roleId (EQUAL)`, `roleName (LIKE)`, `startDate/endDate (BETWEEN)`

Integração com UI
- São recursos read-only; formulários de criação/edição normalmente não se aplicam.
- Para selects (`/options`), a label é simples (id/roleId/salary); a UI pode renderizar uma “timeline” com formatação customizada.

Ativando o preenchimento automático (produção)
- Se desejar povoamento automático via triggers:
  - Criar uma migração adicionando `CREATE TRIGGER` em `funcionarios` (on UPDATE) que chame `fn_trg_funcionarios_hist()`
  - Isso espelha a lógica do projeto Java e mantém as tabelas de histórico em dia quando o salário/cargo é alterado.

