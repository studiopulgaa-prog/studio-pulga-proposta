-- Reversão de db/2026-12-11_ficha_cliente.sql
-- ATENÇÃO: apaga os dados das colunas novas (nicho, início/fim, dados cadastrais, link da Clicksign, vínculo com a proposta).
-- Clientes com status 'onboarding' voltam para 'ativo'; com status 'rascunho' voltam para 'ativo' marcados como rascunho.
begin;

update public.wa_clientes set status = 'ativo' where status = 'onboarding';
update public.wa_clientes set status = 'ativo', rascunho = true where status = 'rascunho';
alter table public.wa_clientes drop constraint if exists wa_clientes_status_check;
alter table public.wa_clientes add constraint wa_clientes_status_check check (status in ('ativo', 'pausado', 'encerrado'));

drop index if exists public.wa_clientes_fim_idx;
alter table public.wa_clientes
  drop column if exists nicho, drop column if exists inicio_contrato, drop column if exists fim_contrato,
  drop column if exists nome_fantasia, drop column if exists razao_social, drop column if exists endereco,
  drop column if exists instagram, drop column if exists email_financeiro, drop column if exists nome_responsavel,
  drop column if exists telefone_responsavel, drop column if exists clicksign_url, drop column if exists proposta_id;

commit;
