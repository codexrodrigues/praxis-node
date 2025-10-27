-- Recalcular totais da folha (folhas_pagamento) a partir de eventos_folha

-- Função de recálculo (idempotente)
drop function if exists fn_recalc_folha_totais(integer) cascade;
create or replace function fn_recalc_folha_totais(folha_id integer)
returns void
language plpgsql
as $$
declare
  v_add numeric;
  v_disc numeric;
begin
  select coalesce(sum(valor), 0) into v_add from eventos_folha where folha_pagamento_id = folha_id and tipo = 'ADICIONAL';
  select coalesce(sum(valor), 0) into v_disc from eventos_folha where folha_pagamento_id = folha_id and tipo = 'DESCONTO';

  update folhas_pagamento fp
     set total_descontos = v_disc,
         salario_liquido = fp.salario_bruto + coalesce(v_add, 0) - coalesce(v_disc, 0)
   where fp.id = folha_id;
end;
$$;

-- Função trigger (idempotente)
drop function if exists fn_trg_eventos_folha_recalc() cascade;
create or replace function fn_trg_eventos_folha_recalc()
returns trigger
language plpgsql
as $$
declare
  v_fid integer;
begin
  v_fid := coalesce(NEW.folha_pagamento_id, OLD.folha_pagamento_id);
  perform fn_recalc_folha_totais(v_fid);
  if (TG_OP = 'DELETE') then
    return OLD;
  else
    return NEW;
  end if;
end;
$$;

-- Trigger (idempotente)
drop trigger if exists trg_eventos_folha_recalc on eventos_folha;
create trigger trg_eventos_folha_recalc
  after insert or update or delete
  on eventos_folha
  for each row
  execute function fn_trg_eventos_folha_recalc();

