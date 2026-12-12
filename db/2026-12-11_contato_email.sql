-- E-mail do contato pedido pelo bot na primeira conversa (11/12/2026)
-- Só ADIÇÕES em wa_contatos (responsáveis e equipe). Nada muda em wa_clientes.email_responsavel
-- (continua sendo o e-mail dos códigos de verificação e só muda pelo admin).
--   email            e-mail do contato (avisos), formato validado, até 200 caracteres
--   email_pedido_em  quando o bot pediu o e-mail pela última vez (pede de novo só depois de 30 dias)
-- Acesso igual ao resto do WhatsApp: RLS ligada, nada para anon/authenticated; o servidor usa as funções wa_* com EMAIL_SECRET.
-- Pode rodar mais de uma vez. Reversão: db/2026-12-11_contato_email_REVERSAO.sql
begin;

alter table public.wa_contatos add column if not exists email text;
alter table public.wa_contatos add column if not exists email_pedido_em timestamptz;

alter table public.wa_contatos drop constraint if exists wa_contatos_email_check;
alter table public.wa_contatos add constraint wa_contatos_email_check check (
  email is null or (char_length(email) <= 200 and email ~* '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$')
);

commit;

-- Conferência (opcional, depois de rodar):
-- select column_name, data_type from information_schema.columns where table_name = 'wa_contatos' and column_name in ('email', 'email_pedido_em');
