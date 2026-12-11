-- Reversão de db/2026-12-11_bot_visitante.sql. Apaga os alertas "lead", tira o tipo, apaga o tema "visitante_sobre"
-- (só se ninguém editou: atualizado_por = 'sistema') e volta a frase antiga do recesso (se a nova estiver lá).
begin;
update public.kb_respostas
   set resposta = replace(resposta, 'nesse período não tem captação nem stories. a equipe não atende nesse período, mas eu continuo aqui pra dúvidas', 'nesse período não tem captação, atendimento nem stories'),
       updated_at = now()
 where chave = 'recesso' and position('a equipe não atende nesse período, mas eu continuo aqui pra dúvidas' in resposta) > 0;
delete from public.kb_respostas where chave = 'visitante_sobre' and atualizado_por = 'sistema';
delete from public.wa_alertas where tipo = 'lead';
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio'));
commit;
