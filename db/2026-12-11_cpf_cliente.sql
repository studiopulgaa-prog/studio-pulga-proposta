-- Cliente com CPF (11/12/2026): wa_clientes.cnpj passa a aceitar CPF (11 dígitos) OU CNPJ (14 dígitos).
-- Só troca a regra (check) da coluna. A coluna continua se chamando "cnpj" e continua ÚNICA (wa_clientes_cnpj_key não muda).
-- Reversão: db/2026-12-11_cpf_cliente_REVERSAO.sql
begin;
alter table public.wa_clientes drop constraint if exists wa_clientes_cnpj_check;
alter table public.wa_clientes add constraint wa_clientes_cnpj_check check (cnpj ~ '^([0-9]{11}|[0-9]{14})$');
commit;
