import { pgTable, serial, text, integer, date, boolean, numeric, varchar } from 'drizzle-orm/pg-core';

// Tabelas conforme modelagem Java (data.sql)

// cargos
export const cargos = pgTable('cargos', {
  id: serial('id').primaryKey(),
  nome: text('nome').notNull(),
  nivel: text('nivel').notNull(),
  descricao: text('descricao'),
  salarioMinimo: numeric('salario_minimo'),
  salarioMaximo: numeric('salario_maximo'),
});

// enderecos
export const enderecos = pgTable('enderecos', {
  id: serial('id').primaryKey(),
  logradouro: text('logradouro').notNull(),
  numero: varchar('numero', { length: 50 }).notNull(),
  complemento: text('complemento'),
  bairro: text('bairro').notNull(),
  cidade: text('cidade').notNull(),
  estado: varchar('estado', { length: 2 }).notNull(),
  cep: varchar('cep', { length: 20 }).notNull(),
  // Relação 1:1 – endereço pertence ao funcionário (FK aplicada via migração SQL para evitar ciclo)
  funcionarioId: integer('funcionario_id').notNull(),
});

// departamentos
export const departamentos = pgTable('departamentos', {
  id: serial('id').primaryKey(),
  nome: text('nome').notNull(),
  codigo: varchar('codigo', { length: 20 }).notNull(),
  // Observação: FK circular para funcionarios.id é aplicada via migração SQL para evitar ciclo de import
  responsavelId: integer('responsavel_id'),
});

// funcionarios
export const funcionarios = pgTable('funcionarios', {
  id: serial('id').primaryKey(),
  nomeCompleto: text('nome_completo').notNull(),
  cpf: varchar('cpf', { length: 20 }).notNull(),
  dataNascimento: date('data_nascimento').notNull(),
  email: text('email').notNull(),
  telefone: varchar('telefone', { length: 30 }).notNull(),
  salario: numeric('salario').notNull(),
  dataAdmissao: date('data_admissao').notNull(),
  ativo: boolean('ativo').notNull(),
  cargoId: integer('cargo_id').notNull().references(() => cargos.id),
  departamentoId: integer('departamento_id').notNull().references(() => departamentos.id),
  // Campos de perfil opcionais (presentes no DB via migração)
  fotoPerfilUrl: text('foto_perfil_url'),
  estadoCivil: text('estado_civil'),
  paisNascimento: text('pais_nascimento'),
  cidadeNascimento: text('cidade_nascimento'),
});

// (FK circular já definida no builder de departamentos)

// dependentes
export const dependentes = pgTable('dependentes', {
  id: serial('id').primaryKey(),
  nomeCompleto: text('nome_completo').notNull(),
  parentesco: text('parentesco').notNull(),
  dataNascimento: date('data_nascimento').notNull(),
  funcionarioId: integer('funcionario_id').notNull().references(() => funcionarios.id),
});

// folhas_pagamento
export const folhasPagamento = pgTable('folhas_pagamento', {
  id: serial('id').primaryKey(),
  ano: integer('ano').notNull(),
  mes: integer('mes').notNull(),
  salarioBruto: numeric('salario_bruto').notNull(),
  totalDescontos: numeric('total_descontos').notNull(),
  salarioLiquido: numeric('salario_liquido').notNull(),
  dataPagamento: date('data_pagamento').notNull(),
  funcionarioId: integer('funcionario_id').notNull().references(() => funcionarios.id),
});

// eventos_folha
export const eventosFolha = pgTable('eventos_folha', {
  id: serial('id').primaryKey(),
  descricao: text('descricao').notNull(),
  tipo: text('tipo').notNull(), // 'ADICIONAL' | 'DESCONTO'
  valor: numeric('valor').notNull(),
  folhaPagamentoId: integer('folha_pagamento_id').notNull().references(() => folhasPagamento.id),
});

// ferias_afastamentos
export const feriasAfastamentos = pgTable('ferias_afastamentos', {
  id: serial('id').primaryKey(),
  tipo: text('tipo').notNull(),
  dataInicio: date('data_inicio').notNull(),
  dataFim: date('data_fim').notNull(),
  observacoes: text('observacoes'),
  funcionarioId: integer('funcionario_id').notNull().references(() => funcionarios.id),
});

// historicos_salariais
export const historicosSalariais = pgTable('historicos_salariais', {
  id: serial('id').primaryKey(),
  funcionarioId: integer('funcionario_id').notNull().references(() => funcionarios.id, { onDelete: 'cascade' }),
  salario: numeric('salario').notNull(),
  dataInicio: date('data_inicio').notNull(),
  dataFim: date('data_fim'),
  motivo: text('motivo'),
});

// historicos_cargos
export const historicosCargos = pgTable('historicos_cargos', {
  id: serial('id').primaryKey(),
  funcionarioId: integer('funcionario_id').notNull().references(() => funcionarios.id, { onDelete: 'cascade' }),
  cargoId: integer('cargo_id').notNull().references(() => cargos.id),
  dataInicio: date('data_inicio').notNull(),
  dataFim: date('data_fim'),
  observacoes: text('observacoes'),
});
