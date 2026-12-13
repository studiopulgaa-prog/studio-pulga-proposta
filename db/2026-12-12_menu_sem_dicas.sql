-- 2026-12-12 — "Dicas de gravação" saiu do menu principal do WhatsApp (as dicas ficam em Gravação › Dicas).
-- Só troca o trecho exato do texto dicas_gravacao que mandava tocar no item antigo. Rodar quantas vezes quiser.
update public.kb_respostas
   set resposta = replace(resposta, 'toca em Dicas de gravação no menu', 'toca em Gravação › Dicas no menu'), updated_at = now()
 where chave = 'dicas_gravacao' and resposta like '%toca em Dicas de gravação no menu%';
