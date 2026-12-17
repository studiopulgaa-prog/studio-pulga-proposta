-- Reversão de 2026-12-17_kb_conteudo_3.sql: volta texto, encaminhar e palavras pela cópia kb_respostas_backup_20261217b,
-- só se ainda estiverem como o SQL deixou (conferido pelo md5 / pelas palavras). A cópia fica guardada.

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'alteracao_video' and b.chave = r.chave and md5(r.resposta) = '0092213aac8a185422960485089aea3f';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'aprovacao' and b.chave = r.chave and md5(r.resposta) = '924c079a4674c462cfd94a8e86fb7193';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'arquivos_brutos' and b.chave = r.chave and md5(r.resposta) = '0c2fb86e4e16b1ea8f557e8056849845';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'artes' and b.chave = r.chave and md5(r.resposta) = 'b8dcceb122eb0e8cc492618681c622d0';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'atraso_pagamento' and b.chave = r.chave and md5(r.resposta) = '4482071cee6242388f8d80f3fb4dbc60';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'audio_microfone' and b.chave = r.chave and md5(r.resposta) = '10fa0b8138a69bb2db783426f3c312d6';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'camera_android' and b.chave = r.chave and md5(r.resposta) = '4004f6a716cae86b2ed32e2e993f91ef';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'camera_iphone' and b.chave = r.chave and md5(r.resposta) = 'e25d5720ddd07507a0f507397805f0ae';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'cancelamento' and b.chave = r.chave and md5(r.resposta) = '17bdc6295746bf24fe3107e0bff2e449';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'diaria' and b.chave = r.chave and md5(r.resposta) = '322e211da723c4a8cc2a218070db8e7e';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'diaria_adicional' and b.chave = r.chave and md5(r.resposta) = '22098959cd7f5f16fd87cc7309b8cd2d';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'dicas_gravacao' and b.chave = r.chave and md5(r.resposta) = 'b254be90d1d705f88a7fe78b7d032e29';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'drone' and b.chave = r.chave and md5(r.resposta) = 'c4b6125970da5b417a4c060c6510e0de';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'enviar_material' and b.chave = r.chave and md5(r.resposta) = '98c6606d07e2fe9342ba41f3acb13693';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'equipe_cliente' and b.chave = r.chave and md5(r.resposta) = '103aa1a53c4b975330d60d9587c9286e';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'estabilidade' and b.chave = r.chave and md5(r.resposta) = '3ff569e7e0c6aedf852cd3fe5937dc3e';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'feriados' and b.chave = r.chave and md5(r.resposta) = 'fa347c9e56babdea814ee7ed670c997f';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'horario' and b.chave = r.chave and md5(r.resposta) = '51e84d608505f87ac254ec0392c9acd2';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'limpar_lente' and b.chave = r.chave and md5(r.resposta) = '86349fb194693e82819cfd0673e5c97b';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'login_instagram' and b.chave = r.chave and md5(r.resposta) = '8cb6fbf8970e54eb3cbba6e69efaad38';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'luz_natural' and b.chave = r.chave and md5(r.resposta) = 'e06c88019b1f60f905b1cf16fedd8de9';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'post_extra' and b.chave = r.chave and md5(r.resposta) = '735970d16665256e7372a566beef3253';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'prazos' and b.chave = r.chave and md5(r.resposta) = 'fdb6c0bf89b7d7818e61e06e5ad40bd5';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'raio' and b.chave = r.chave and md5(r.resposta) = 'f4e9ac50013ffb7cad4ac63a1dcd5b7a';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'recesso' and b.chave = r.chave and md5(r.resposta) = '9366ee938a75be5dd36c0d0903a096e0';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'remarcar_diaria' and b.chave = r.chave and md5(r.resposta) = 'c234f37754dcc9208d85cb8b3c5e3f31';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'resultados' and b.chave = r.chave and md5(r.resposta) = '30d4ac6f7a1b4d60a2da7157f2f2dbbf';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'revisoes' and b.chave = r.chave and md5(r.resposta) = '0092213aac8a185422960485089aea3f';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'segunda_via' and b.chave = r.chave and md5(r.resposta) = '3ec0d9a2ae2c920fe4f1fdbf191d7c32';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'stories' and b.chave = r.chave and md5(r.resposta) = 'a3cc497885afcf0efa0a49905ee6082d';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'trafego' and b.chave = r.chave and md5(r.resposta) = 'd98b1be341240c42e31571c6d0ded14d';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'trello' and b.chave = r.chave and md5(r.resposta) = '924c079a4674c462cfd94a8e86fb7193';

update public.kb_respostas r set resposta = b.resposta, encaminhar = b.encaminhar, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'visitante_sobre' and b.chave = r.chave and md5(r.resposta) = '32b6632d9cce1d716b06b73e3e1e0a3f';

update public.kb_respostas r set palavras = b.palavras, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'horario' and b.chave = r.chave and r.palavras = '["horario","que horas","atendimento","demora pra responder","demora para responder","demoram pra responder","responde"]'::jsonb;
update public.kb_respostas r set palavras = b.palavras, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'prazos' and b.chave = r.chave and r.palavras = '["prazo","quando fica pronto","entrega","quanto tempo","quanto demora","demora pra ficar pronto","demora","pronto"]'::jsonb;
update public.kb_respostas r set palavras = b.palavras, updated_at = now()
  from public.kb_respostas_backup_20261217b b
 where r.chave = 'alteracao_video' and b.chave = r.chave and r.palavras = '["alteração","alteracao","alterar","ajuste","mudar o vídeo","trocar","alterar o video","mudar o video","editar o video"]'::jsonb;
