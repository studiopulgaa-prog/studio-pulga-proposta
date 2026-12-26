-- 2026-12-26 · pendência "Dúvida de conteúdo" (bot do WhatsApp)
-- SÓ ADIÇÃO: o tipo de alerta 'duvida_conteudo' passa a ser aceito. Nenhum dado é alterado.
-- Antes de rodar este SQL, o bot já funciona: a dúvida de conteúdo cai como alerta comum ("Dúvida de conteúdo · ...").
-- Reverter: db/2026-12-26_duvida_conteudo_REVERSAO.sql
begin;
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio', 'lead', 'assinatura', 'duvida_conteudo'));
commit;
-- conferir: select pg_get_constraintdef(oid) from pg_constraint where conname = 'wa_alertas_tipo_check';
