-- Follow-up: arquivo automático das propostas paradas (11/12/2026, pacote pré-recesso, parte 4)
-- Rodar DEPOIS de db/2026-12-11_novo_cliente.sql. Só ADIÇÕES:
--   tabela os_follow: quando a proposta foi RESTAURADA do arquivo (e por quem). O arquivo em si é automático
--   (mais de 60 dias sem nenhuma ação); restaurar conta como ação e traz a proposta de volta para a lista do Início.
--   Nada na tabela propostas é alterado.
-- Reversão: db/2026-12-11_follow_arquivo_REVERSAO.sql
begin;

create table if not exists public.os_follow (
  proposta_id uuid primary key references public.propostas(id) on delete cascade,
  restaurada_em timestamptz not null default now(),
  restaurada_por text check (restaurada_por is null or restaurada_por in ('isaque', 'ju'))
);
alter table public.os_follow enable row level security;
revoke all on public.os_follow from anon, authenticated;

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas','wa_midias','wa_drive_dias','wa_autorizacoes','os_pendencias','os_follow']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

commit;
