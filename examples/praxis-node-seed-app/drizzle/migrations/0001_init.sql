create table cargos
(
    id             serial
        primary key,
    nome           text not null,
    nivel          text not null,
    descricao      text,
    salario_minimo numeric,
    salario_maximo numeric
);

alter table cargos
    owner to neondb_owner;

create table departamentos
(
    id             serial
        primary key,
    nome           text        not null,
    codigo         varchar(20) not null,
    responsavel_id integer
);

alter table departamentos
    owner to neondb_owner;

create table funcionarios
(
    id                serial
        primary key,
    nome_completo     text        not null,
    cpf               varchar(20) not null,
    data_nascimento   date        not null,
    email             text        not null,
    telefone          varchar(30) not null,
    salario           numeric     not null,
    data_admissao     date        not null,
    ativo             boolean     not null,
    cargo_id          integer     not null
        references cargos,
    departamento_id   integer     not null
        references departamentos,
    foto_perfil_url   text,
    estado_civil      text
        constraint funcionarios_estado_civil_chk
            check ((estado_civil IS NULL) OR (estado_civil = ANY
                                              (ARRAY ['SOLTEIRO'::text, 'CASADO'::text, 'DIVORCIADO'::text, 'VIUVO'::text, 'UNIAO_ESTAVEL'::text]))),
    pais_nascimento   text,
    cidade_nascimento text
);

alter table funcionarios
    owner to neondb_owner;

create table enderecos
(
    id             serial
        primary key,
    logradouro     text        not null,
    numero         varchar(50) not null,
    complemento    text,
    bairro         text        not null,
    cidade         text        not null,
    estado         varchar(2)  not null,
    cep            varchar(20) not null,
    funcionario_id integer     not null
        constraint enderecos_funcionario_id_uniq
            unique
        constraint enderecos_funcionario_fk
            references funcionarios
                on delete cascade
);

alter table enderecos
    owner to neondb_owner;

alter table departamentos
    add constraint departamentos_responsavel_fk
        foreign key (responsavel_id) references funcionarios;

create table dependentes
(
    id              serial
        primary key,
    nome_completo   text    not null,
    parentesco      text    not null,
    data_nascimento date    not null,
    funcionario_id  integer not null
        references funcionarios
);

alter table dependentes
    owner to neondb_owner;

create table folhas_pagamento
(
    id              serial
        primary key,
    ano             integer not null,
    mes             integer not null,
    salario_bruto   numeric not null,
    total_descontos numeric not null,
    salario_liquido numeric not null,
    data_pagamento  date    not null,
    funcionario_id  integer not null
        references funcionarios
);

alter table folhas_pagamento
    owner to neondb_owner;

create table eventos_folha
(
    id                 serial
        primary key,
    descricao          text    not null,
    tipo               text    not null,
    valor              numeric not null,
    folha_pagamento_id integer not null
        references folhas_pagamento
);

alter table eventos_folha
    owner to neondb_owner;

create table ferias_afastamentos
(
    id             serial
        primary key,
    tipo           text    not null,
    data_inicio    date    not null,
    data_fim       date    not null,
    observacoes    text,
    funcionario_id integer not null
        references funcionarios
);

alter table ferias_afastamentos
    owner to neondb_owner;

create table historicos_salariais
(
    id             serial
        primary key,
    funcionario_id integer not null
        references funcionarios
            on delete cascade,
    salario        numeric not null,
    data_inicio    date    not null,
    data_fim       date,
    motivo         text
);

alter table historicos_salariais
    owner to neondb_owner;

create table historicos_cargos
(
    id             serial
        primary key,
    funcionario_id integer not null
        references funcionarios
            on delete cascade,
    cargo_id       integer not null
        references cargos,
    data_inicio    date    not null,
    data_fim       date,
    observacoes    text
);

alter table historicos_cargos
    owner to neondb_owner;

create function fn_trg_funcionarios_hist() returns trigger
    language plpgsql
as
    $$
BEGIN
    -- Histórico salarial
    IF NEW.salario IS DISTINCT FROM OLD.salario THEN
        UPDATE historicos_salariais
        SET data_fim = COALESCE(data_fim, CURRENT_DATE)
        WHERE funcionario_id = OLD.id AND data_fim IS NULL;
        INSERT INTO historicos_salariais (funcionario_id, salario, data_inicio, motivo)
        VALUES (NEW.id, NEW.salario, CURRENT_DATE, 'Ajuste salarial');
    END IF;

    -- Histórico de cargos
    IF NEW.cargo_id IS DISTINCT FROM OLD.cargo_id THEN
        UPDATE historicos_cargos
        SET data_fim = COALESCE(data_fim, CURRENT_DATE)
        WHERE funcionario_id = OLD.id AND data_fim IS NULL;
        INSERT INTO historicos_cargos (funcionario_id, cargo_id, data_inicio, observacoes)
        VALUES (NEW.id, NEW.cargo_id, CURRENT_DATE, 'Mudança de cargo');
    END IF;

    RETURN NEW;
END;
$$;

alter function fn_trg_funcionarios_hist() owner to neondb_owner;

-- Remover se existir (idempotência)
drop trigger if exists trg_funcionarios_hist on funcionarios;

-- Disparar APÓS UPDATE dos campos monitorados
create trigger trg_funcionarios_hist
  after update of salario, cargo_id on funcionarios
  for each row
  execute function fn_trg_funcionarios_hist();
