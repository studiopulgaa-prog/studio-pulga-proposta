-- Reversão de db/2026-12-12_cobranca_assinatura.sql
-- ATENÇÃO: apaga as marcações de tipo de cobrança, o controle dos lembretes de assinatura e quem recebe a cobrança.
-- Antes de rodar, volte o código para o commit anterior (senão o servidor tenta usar o que foi apagado).
begin;

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas','wa_midias','wa_drive_dias','wa_autorizacoes','os_pendencias','os_follow']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

delete from public.wa_alertas where tipo = 'assinatura';
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio', 'lead'));

drop table if exists public.wa_assinaturas;
drop table if exists public.wa_cobranca_tipo;
drop index if exists public.wa_contatos_um_cobranca;
alter table public.wa_contatos drop column if exists recebe_cobranca;

commit;
