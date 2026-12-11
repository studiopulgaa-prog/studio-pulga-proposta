-- Reversão de db/2026-12-11_equipe_cliente.sql
-- ATENÇÃO: apaga os pedidos de autorização e o cargo dos contatos. Números já liberados como equipe continuam como estão.
-- Volta as listas ao estado de db/2026-12-03_kb_respostas.sql (se o SQL do Drive tiver sido rodado, rode-o de novo depois desta reversão).
begin;

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

delete from public.wa_alertas where tipo in ('autorizacao', 'audio', 'drive_pasta', 'drive_falhou');
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia'));

drop table if exists public.wa_autorizacoes;
alter table public.wa_contatos drop column if exists cargo;

commit;
