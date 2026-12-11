-- Bot do WhatsApp: visitante com pergunta livre + recesso (11/12/2026)
-- Rodar DEPOIS dos SQLs anteriores. Faz 3 coisas:
--   1) alerta novo "lead" (visitante deixou nome, empresa, cidade e @ para a equipe chamar);
--   2) tema novo na base "visitante_sobre" (o que o Studio faz, para quem ainda não é cliente; sem preço).
--      Só insere: se a chave já existir, não mexe;
--   3) no texto do tema "recesso", troca SÓ o trecho "nesse período não tem captação, atendimento nem stories"
--      por "nesse período não tem captação nem stories. a equipe não atende nesse período, mas eu continuo aqui pra dúvidas".
--      Se o texto já tiver sido editado e não tiver esse trecho, nada muda.
-- Reversão: db/2026-12-11_bot_visitante_REVERSAO.sql
begin;

alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio', 'lead'));

insert into public.kb_respostas (chave, tema, pergunta_exemplo, resposta, planos, palavras, encaminhar, ordem, atualizado_por) values
('visitante_sobre', 'O que o Studio faz (visitante)', 'como funciona o trabalho de vocês?',
 'a studio pulga produz conteúdo para arquitetura, interiores, construtoras e lojas do setor 💫 captação de foto e vídeo, edição, gestão do instagram e direção criativa, na baixada santista e em são paulo. trabalhamos com planos mensais, e os valores a gente combina numa conversa, de acordo com o que você precisa.',
 '[]'::jsonb, '["quanto custa", "preco", "valor", "servico", "servicos", "como funciona", "o que voces fazem", "orcamento", "planos"]'::jsonb, false, 5, 'sistema')
on conflict (chave) do nothing;

update public.kb_respostas
   set resposta = replace(resposta, 'nesse período não tem captação, atendimento nem stories', 'nesse período não tem captação nem stories. a equipe não atende nesse período, mas eu continuo aqui pra dúvidas'),
       updated_at = now()
 where chave = 'recesso' and position('nesse período não tem captação, atendimento nem stories' in resposta) > 0;

commit;
