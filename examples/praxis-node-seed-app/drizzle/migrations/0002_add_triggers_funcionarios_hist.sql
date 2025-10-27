-- Remover se existir (idempotência)
drop trigger if exists trg_funcionarios_hist on funcionarios;

-- Disparar APÓS UPDATE dos campos monitorados
create trigger trg_funcionarios_hist
  after update of salario, cargo_id on funcionarios
  for each row
  execute function fn_trg_funcionarios_hist();

