-- Reversão de 2026-12-17_kb_formatacao_2.sql: volta texto e palavras pela cópia kb_respostas_backup_20261217,
-- só se ainda estiverem como o SQL deixou (conferido pelo md5 / pelas palavras). A cópia fica guardada.

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'alteracao_video' and b.chave = r.chave and md5(r.resposta) = '8bd5221b5d417d5192cf154021f8bbb3';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'aprovacao' and b.chave = r.chave and md5(r.resposta) = '2edaff4805b55757160d0592eb05876a';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'arquivos_brutos' and b.chave = r.chave and md5(r.resposta) = '2a14b714b99820f958e0bcaf6108bb0d';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'artes' and b.chave = r.chave and md5(r.resposta) = '820796e1a670e6ac6114e2bab231fcf2';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'atraso_pagamento' and b.chave = r.chave and md5(r.resposta) = 'f66922436921bcaac62eecc9e2e677b3';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'audio_microfone' and b.chave = r.chave and md5(r.resposta) = '10fa0b8138a69bb2db783426f3c312d6';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'camera_android' and b.chave = r.chave and md5(r.resposta) = '4004f6a716cae86b2ed32e2e993f91ef';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'camera_iphone' and b.chave = r.chave and md5(r.resposta) = 'e25d5720ddd07507a0f507397805f0ae';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'cancelamento' and b.chave = r.chave and md5(r.resposta) = '895b8ebb0bf853e8d4606723dd4c91f1';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'diaria' and b.chave = r.chave and md5(r.resposta) = '6a3b982147ef99ce49d319783034db02';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'diaria_adicional' and b.chave = r.chave and md5(r.resposta) = 'f4bc047ea06078cf7a9b7ded0b0d4d85';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'dicas_gravacao' and b.chave = r.chave and md5(r.resposta) = 'b254be90d1d705f88a7fe78b7d032e29';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'drone' and b.chave = r.chave and md5(r.resposta) = '959b5c8fa4f94795c5cdaf4185d34eb9';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'enviar_material' and b.chave = r.chave and md5(r.resposta) = '98c6606d07e2fe9342ba41f3acb13693';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'equipe_cliente' and b.chave = r.chave and md5(r.resposta) = '7c20abd4324a8e2c28bd99df6999fdf0';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'estabilidade' and b.chave = r.chave and md5(r.resposta) = '3ff569e7e0c6aedf852cd3fe5937dc3e';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'feriados' and b.chave = r.chave and md5(r.resposta) = 'd30eba49552d20f80f23b3f006b512e0';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'horario' and b.chave = r.chave and md5(r.resposta) = '51e84d608505f87ac254ec0392c9acd2';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'limpar_lente' and b.chave = r.chave and md5(r.resposta) = '86349fb194693e82819cfd0673e5c97b';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'login_instagram' and b.chave = r.chave and md5(r.resposta) = '8cb6fbf8970e54eb3cbba6e69efaad38';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'luz_natural' and b.chave = r.chave and md5(r.resposta) = 'e06c88019b1f60f905b1cf16fedd8de9';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'post_extra' and b.chave = r.chave and md5(r.resposta) = '8eca9a9d7786bb05e31a7fae097aa179';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'prazos' and b.chave = r.chave and md5(r.resposta) = '950b4c85672a6d634c4cee05082578b7';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'raio' and b.chave = r.chave and md5(r.resposta) = '4f945d9ced4db6c9e47edfabecb6e5f9';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'recesso' and b.chave = r.chave and md5(r.resposta) = '9b04163d87719d8a2697a0a53ea64af5';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'remarcar_diaria' and b.chave = r.chave and md5(r.resposta) = '364bf5073c5ffb85ee96eff375547ed8';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'resultados' and b.chave = r.chave and md5(r.resposta) = '1e017aced9794bd4bb0df7cfae4c137b';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'revisoes' and b.chave = r.chave and md5(r.resposta) = '8bd5221b5d417d5192cf154021f8bbb3';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'segunda_via' and b.chave = r.chave and md5(r.resposta) = '3ec0d9a2ae2c920fe4f1fdbf191d7c32';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'stories' and b.chave = r.chave and md5(r.resposta) = '373a3e192bae10044ea6f46810dd76a0';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'trafego' and b.chave = r.chave and md5(r.resposta) = 'cf11ce4736a723e84b1970fc255f25f8';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'trello' and b.chave = r.chave and md5(r.resposta) = '2edaff4805b55757160d0592eb05876a';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'visitante_sobre' and b.chave = r.chave and md5(r.resposta) = '32b6632d9cce1d716b06b73e3e1e0a3f';

update public.kb_respostas r set palavras = b.palavras, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'horario' and b.chave = r.chave and r.palavras = '["horario","que horas","atendimento","demora pra responder","demora para responder","demoram pra responder","responde"]'::jsonb;
update public.kb_respostas r set palavras = b.palavras, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'prazos' and b.chave = r.chave and r.palavras = '["prazo","quando fica pronto","entrega","quanto tempo","quanto demora","demora pra ficar pronto","demora","pronto"]'::jsonb;
update public.kb_respostas r set palavras = b.palavras, updated_at = now()
  from public.kb_respostas_backup_20261217 b
 where r.chave = 'alteracao_video' and b.chave = r.chave and r.palavras = '["alteração","alteracao","alterar","ajuste","mudar o vídeo","trocar","alterar o video","mudar o video","editar o video"]'::jsonb;
