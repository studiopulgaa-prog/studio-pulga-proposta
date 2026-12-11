-- Reversão de db/2026-12-11_cpf_cliente.sql: volta a aceitar só CNPJ (14 dígitos).
-- Para com erro (sem mudar nada) se já existir cliente cadastrado com CPF: apague ou troque esses cadastros antes.
begin;
do $$ begin
  if exists (select 1 from public.wa_clientes where cnpj ~ '^[0-9]{11}$') then
    raise exception 'existe cliente com CPF cadastrado; troque ou apague esses cadastros antes de reverter';
  end if;
end $$;
alter table public.wa_clientes drop constraint if exists wa_clientes_cnpj_check;
alter table public.wa_clientes add constraint wa_clientes_cnpj_check check (cnpj ~ '^[0-9]{14}$');
commit;
