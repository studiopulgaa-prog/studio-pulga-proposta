-- Reversão de db/2026-12-11_contato_email.sql
-- ATENÇÃO: apaga os e-mails dos contatos que o bot ou o admin salvaram. wa_clientes não é tocada.
-- Antes de rodar, volte o código para o commit anterior (senão o bot tenta gravar colunas que não existem).
begin;

alter table public.wa_contatos drop constraint if exists wa_contatos_email_check;
alter table public.wa_contatos drop column if exists email_pedido_em;
alter table public.wa_contatos drop column if exists email;

commit;
