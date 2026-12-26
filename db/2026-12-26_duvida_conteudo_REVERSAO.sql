-- 2026-12-26 · reverte db/2026-12-26_duvida_conteudo.sql
-- Os alertas 'duvida_conteudo' já criados viram 'handoff' (com o texto "Dúvida de conteúdo · ..."), para o check antigo voltar.
begin;
update public.wa_alertas set tipo = 'handoff', resumo = left('Dúvida de conteúdo · ' || coalesce(resumo, ''), 300) where tipo = 'duvida_conteudo';
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio', 'lead', 'assinatura'));
commit;
