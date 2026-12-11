-- Reversão de db/2026-12-11_kb_dicas.sql (parte 5). Apaga SÓ as chaves que aquele arquivo criou
-- e que ninguém editou depois (atualizado_por = 'sistema'). Editadas pela equipe ficam.
begin;
delete from public.kb_respostas
 where chave in ('dicas_gravacao','camera_iphone','camera_android','limpar_lente','luz_natural','audio_microfone','estabilidade','segunda_via','alteracao_video','equipe_cliente','trello')
   and atualizado_por = 'sistema';
commit;
