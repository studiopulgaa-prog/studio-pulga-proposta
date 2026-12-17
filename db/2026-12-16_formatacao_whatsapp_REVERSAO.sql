-- Reversão de 2026-12-16_formatacao_whatsapp.sql: volta cada texto ao de antes (pela cópia kb_respostas_backup_20261216),
-- só se ele ainda for o texto formatado (conferido pelo md5). A cópia fica guardada (não é apagada).

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'alteracao_video' and b.chave = r.chave and md5(r.resposta) = '79bca2a60624462c4215b8580fcdc10d';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'aprovacao' and b.chave = r.chave and md5(r.resposta) = '1d1cc97e42d60d1cb5ce108533b686ba';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'arquivos_brutos' and b.chave = r.chave and md5(r.resposta) = '507932340ceb25da4da1c9df4c830965';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'artes' and b.chave = r.chave and md5(r.resposta) = '6ac1b13d260147fb9293be87c2eaaaef';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'atraso_pagamento' and b.chave = r.chave and md5(r.resposta) = 'fe8132c825e4ed738937166a1ea0523e';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'audio_microfone' and b.chave = r.chave and md5(r.resposta) = '1641e1abcc30e16a0033487dfc3a25d7';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'camera_android' and b.chave = r.chave and md5(r.resposta) = 'e4debca90b95d26e76945ea09758c36a';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'camera_iphone' and b.chave = r.chave and md5(r.resposta) = 'f06c6a2ceb6f3d9ed72b8bf63c4a1bcf';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'cancelamento' and b.chave = r.chave and md5(r.resposta) = '337cf80a2a6c5569e18e0f094ad0db7a';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'diaria' and b.chave = r.chave and md5(r.resposta) = '2c0d41354430a142594542b789432e2e';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'diaria_adicional' and b.chave = r.chave and md5(r.resposta) = '7bee36c17504113fd53d4c41536eaa62';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'dicas_gravacao' and b.chave = r.chave and md5(r.resposta) = '46cfdc83a555a572c6d24e73c78c46df';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'drone' and b.chave = r.chave and md5(r.resposta) = '7381d5db58aeb7ec2e7a4000256b25ed';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'enviar_material' and b.chave = r.chave and md5(r.resposta) = '6e5b8d34f2a1f2a90bd87b8111e8cfa7';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'equipe_cliente' and b.chave = r.chave and md5(r.resposta) = '6de6d2fd2f85c02924decf827e347f32';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'estabilidade' and b.chave = r.chave and md5(r.resposta) = 'a7c46b7f033e9849b5439de09061fc64';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'feriados' and b.chave = r.chave and md5(r.resposta) = '431ab505af94379cde7650d2195b83e0';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'horario' and b.chave = r.chave and md5(r.resposta) = '0fe95d4ec92918a97d34ee416bdc4107';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'limpar_lente' and b.chave = r.chave and md5(r.resposta) = '01d8bf7de9fe4d58616ab8be020e7c3a';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'login_instagram' and b.chave = r.chave and md5(r.resposta) = '93f6734ce24e5c60881148077eb6ca10';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'luz_natural' and b.chave = r.chave and md5(r.resposta) = '48208f9fb5b4c5d98ba92db063b544da';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'post_extra' and b.chave = r.chave and md5(r.resposta) = 'e423ec6a2926aefc8cc1b7fb684150de';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'prazos' and b.chave = r.chave and md5(r.resposta) = '82f403fe4136dd2f538ede1b7f37fb3c';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'raio' and b.chave = r.chave and md5(r.resposta) = '2f15bf76f1add61dc0af01b251948761';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'recesso' and b.chave = r.chave and md5(r.resposta) = '6bac1ccd35ecbffdf9d44568490f0c3a';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'remarcar_diaria' and b.chave = r.chave and md5(r.resposta) = '23b0a99a522828a8a9d8ca750d20ee26';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'resultados' and b.chave = r.chave and md5(r.resposta) = '941e6c0c62eec422f12619b9daec1b03';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'revisoes' and b.chave = r.chave and md5(r.resposta) = '10fc23fadb7735cf16bf59d4401af53f';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'segunda_via' and b.chave = r.chave and md5(r.resposta) = '0d3f682dd3c390b1a3cb96665376f7f4';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'stories' and b.chave = r.chave and md5(r.resposta) = 'fa7dc0dce6b1e86835a4f1462f6d0d3a';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'trafego' and b.chave = r.chave and md5(r.resposta) = '239f16089418b43e6fb8f1592320e808';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'trello' and b.chave = r.chave and md5(r.resposta) = '237d2b91ea74cf257be47d7a011d69d5';

update public.kb_respostas r set resposta = b.resposta, updated_at = now()
  from public.kb_respostas_backup_20261216 b
 where r.chave = 'visitante_sobre' and b.chave = r.chave and md5(r.resposta) = '921d98dd12298730f58c134d40b1639a';
