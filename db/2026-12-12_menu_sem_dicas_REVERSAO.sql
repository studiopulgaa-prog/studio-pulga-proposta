-- Reversão de 2026-12-12_menu_sem_dicas.sql: volta o trecho do texto dicas_gravacao.
update public.kb_respostas
   set resposta = replace(resposta, 'toca em Gravação › Dicas no menu', 'toca em Dicas de gravação no menu'), updated_at = now()
 where chave = 'dicas_gravacao' and resposta like '%toca em Gravação › Dicas no menu%';
