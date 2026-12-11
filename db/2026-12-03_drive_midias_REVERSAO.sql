-- Reversão de db/2026-12-03_drive_midias.sql (material do suporte → Drive).
-- ATENÇÃO: apaga a fila de mídias e o registro das pastas do dia. Os ARQUIVOS já enviados ao Drive continuam lá.
-- Volta as listas ao estado sem as tabelas/alertas do Drive (mantém os de 11/12).
begin;

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas','wa_autorizacoes','os_pendencias','os_follow']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

delete from public.wa_alertas where tipo in ('drive_pasta', 'drive_falhou');
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'autorizacao', 'audio'));

drop table if exists public.wa_drive_dias;
drop table if exists public.wa_midias;

commit;
