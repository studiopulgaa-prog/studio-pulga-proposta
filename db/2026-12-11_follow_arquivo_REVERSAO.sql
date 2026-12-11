-- Reversão de db/2026-12-11_follow_arquivo.sql (parte 4). As propostas restauradas voltam a ficar no arquivo automático.
begin;
create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas','wa_midias','wa_drive_dias','wa_autorizacoes','os_pendencias']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;
drop table if exists public.os_follow;
commit;
