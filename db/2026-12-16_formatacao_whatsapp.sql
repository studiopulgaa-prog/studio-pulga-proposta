-- 2026-12-16 — Base de respostas (kb_respostas) no padrão novo do WhatsApp: título em negrito, blocos curtos, tópicos.
-- MESMO conteúdo de antes (regras, números e prazos iguais); só a forma muda. Inclui diaria, artes e stories
-- (textos editados pelo Isaque): conteúdo mantido, só a forma.
-- Seguro e idempotente:
--  1) antes de tudo, guarda uma cópia dos textos atuais em kb_respostas_backup_20261216 (só na 1ª vez; RLS ligado, sem acesso pelo navegador);
--  2) cada UPDATE só troca o texto se ele ainda for EXATAMENTE o de 16/12 (conferido pelo md5). Texto editado depois fica como está.
-- Não apaga nada. Reversão: db/2026-12-16_formatacao_whatsapp_REVERSAO.sql (volta pela cópia).

create table if not exists public.kb_respostas_backup_20261216 as
  select chave, resposta, now() as copiado_em from public.kb_respostas;
alter table public.kb_respostas_backup_20261216 enable row level security;

update public.kb_respostas set resposta = $k$*Pedir alteração no vídeo* ✏️

• Manda tudo numa mensagem só, com o minuto e o que mudar (ex.: "0:12 trocar a música")
• Cada material tem até *2 revisões*

_Mudança de conceito ou regravação já é um serviço novo_ 💫$k$, updated_at = now()
 where chave = 'alteracao_video' and md5(resposta) = '4118f790a02b7d6ba6975760e716121f';

update public.kb_respostas set resposta = $k$*Aprovação* ✅

• *Feed:* pelo Trello, é só comentar "aprovado" no card, em até *48h*
• *Stories:* podem ser aprovados aqui no WhatsApp

⚠️ Sem resposta, o studio pode não publicar 🫂$k$, updated_at = now()
 where chave = 'aprovacao' and md5(resposta) = '02edb4954011ac91c8798fb4811120b3';

update public.kb_respostas set resposta = $k$*Arquivos brutos e encerramento* 🗂️

• Os arquivos brutos não são entregues
• No encerramento, o material editado fica num Drive organizado, disponível por *5 dias corridos* depois do envio do link$k$, updated_at = now()
 where chave = 'arquivos_brutos' and md5(resposta) = '122b8004e65573d8b4d8724a1b52a08b';

update public.kb_respostas set resposta = $k$*Artes e design gráfico* 🎨

✅ *Planos 02 e 03:* datas comemorativas, feriados e aniversários são conteúdo temático e já estão inclusos (o plano 01 não tem artes).

⚠️ *Design gráfico* (convite, vaga, placa, folder e impresso): incluso só no plano 03; nos outros planos, orçamos à parte 💌$k$, updated_at = now()
 where chave = 'artes' and md5(resposta) = 'f303a1042f11b32547b6939dd27feb37';

update public.kb_respostas set resposta = $k$*Pagamento em atraso* ⚠️

• Multa de *2%* e juros de *1% ao mês*
• Depois de *5 dias*, os serviços podem ser pausados

_Cobrança e boleto eu só trato com o responsável do contrato._$k$, updated_at = now()
 where chave = 'atraso_pagamento' and md5(resposta) = 'ba8b5d02012b43a50f1b50a833131efb';

update public.kb_respostas set resposta = $k$*Áudio limpinho* 🎙️

• Fala perto do celular (de um palmo a um braço)
• Em lugar sem eco e sem barulho (ar-condicionado, obra, rua)
• Microfone de lapela ajuda muito
• Grava 5 segundos de teste e escuta antes de gravar tudo$k$, updated_at = now()
 where chave = 'audio_microfone' and md5(resposta) = 'e9003e5fbae1151084e88fdf1d2bca2a';

update public.kb_respostas set resposta = $k$*Câmera do Android* 📱

_Os nomes mudam um pouco de marca pra marca._

1. Câmera > engrenagem > Tamanho do vídeo: *4K (UHD) a 30 fps*
2. Liga as linhas de grade
3. Desliga o vídeo HDR / HDR10+
4. Grava na vertical (9:16), no modo vídeo, com a lente 1x$k$, updated_at = now()
 where chave = 'camera_android' and md5(resposta) = '1ef498f8e73595590ff6ad5e066fe683';

update public.kb_respostas set resposta = $k$*Câmera do iPhone* 📱

1. Ajustes > Câmera > Gravar Vídeo > *4K a 30 fps*
2. Ajustes > Câmera > Grade: *ligada* (ajuda a alinhar)
3. Em Gravar Vídeo, desliga o *Vídeo HDR* (as cores ficam mais fiéis nas redes)
4. Grava na vertical (9:16), no modo vídeo, com a lente 1x$k$, updated_at = now()
 where chave = 'camera_iphone' and md5(resposta) = '34cc3120725b393f3a6378770739ea18';

update public.kb_respostas set resposta = $k$*Cancelamento* 🫂

• Precisa de aviso de *30 dias*
• Multa de *30% dos meses restantes* (20% na renovação)

Esse assunto é com a equipe, já avisei por aqui 🫂$k$, updated_at = now()
 where chave = 'cancelamento' and md5(resposta) = '8ba68888ff7f4eef0495aa41fe57611f';

update public.kb_respostas set resposta = $k$*Diária de captação* 🎥

A diária tem data fixa no mês:
• Plano 01: 1 diária de até *2h* (até 3 conteúdos de 1 min)
• Plano 02: 1 diária de até *3h*
• Plano 03: 2 diárias de até *3h*

⚠️ Tem tolerância de 20 min; depois disso, é cobrado *R$ 140 por hora iniciada*.$k$, updated_at = now()
 where chave = 'diaria' and md5(resposta) = '2a08c4bb42451238b22e71d2ff5eca3d';

update public.kb_respostas set resposta = $k$*Diária adicional* 🎥

Diária adicional ou gravação fora da data combinada:
• É cobrada à parte
• Precisa ser pedida com *72h* de antecedência
• Depende da agenda 💫$k$, updated_at = now()
 where chave = 'diaria_adicional' and md5(resposta) = '1809730db053c51fc8d90c3d633332a8';

update public.kb_respostas set resposta = $k$*Dicas rapidinhas pra gravar bem* 🎬

• Celular na vertical (9:16) e lente limpa
• Luz natural de frente ou de lado, nunca atrás
• Segura firme com as duas mãos e mexe devagar
• Fala pertinho do celular, em lugar sem eco
• Takes de 5 a 30 segundos, com 2 segundos parado no começo e no fim

_Quer o passo a passo da câmera? Toca em Gravação › Dicas no menu_ 💫$k$, updated_at = now()
 where chave = 'dicas_gravacao' and md5(resposta) = 'b6216e9c4b409f9ca282600d36845142';

update public.kb_respostas set resposta = $k$*Drone* 🚁

Drone é só no *plano 03* ou contratado à parte 💫$k$, updated_at = now()
 where chave = 'drone' and md5(resposta) = '0b38b41d2296fae7c784389026b795f3';

update public.kb_respostas set resposta = $k$*Como enviar material* 📎

Manda aqui no suporte, sempre como *DOCUMENTO* (assim não perde qualidade) 💫

📱 iPhone: toca no + > Documento > Escolher foto ou vídeo > seleciona > Enviar
🤖 Android: toca no clipe 📎 > Documento > Procurar outros documentos > Galeria (ou Imagens/Vídeos) > seleciona > Enviar

*Os 4 dados* 📝

1. Onde (obra e cidade)
2. O que foi feito
3. Quem (arquiteto e @)
4. Se pode marcar$k$, updated_at = now()
 where chave = 'enviar_material' and md5(resposta) = '55c04d845eb1c1b9e8bdd46e254f71ba';

update public.kb_respostas set resposta = $k$*O que a equipe do cliente pode pedir* 🫂

✅ Pode falar comigo sobre:
• Gravação
• Envio de material
• Aprovação de stories
• Prazos e dúvidas do plano

⚠️ Financeiro, boleto, contrato e cancelamento são só com o *responsável do contrato*.$k$, updated_at = now()
 where chave = 'equipe_cliente' and md5(resposta) = '98b7050f1130c0834abeb581f92f8b6f';

update public.kb_respostas set resposta = $k$*Imagem firme* 🤳

• Segura com as duas mãos, cotovelos colados no corpo, e anda devagar
• Se tiver, usa tripé ou estabilizador (gimbal)
• Nada de zoom gravando: prefere chegar mais perto$k$, updated_at = now()
 where chave = 'estabilidade' and md5(resposta) = '82566029abd2ae7349baffa020424996';

update public.kb_respostas set resposta = $k$*Feriados e fins de semana* 📅

Em feriados e fins de semana não tem atendimento.

⚠️ Conteúdo para essas datas precisa chegar com *5 dias úteis* de antecedência 💌$k$, updated_at = now()
 where chave = 'feriados' and md5(resposta) = '9dcf536721d7a4197def9265398dac6c';

update public.kb_respostas set resposta = $k$*Horário de atendimento* 🕘

De *segunda a sexta, das 9h às 18h*.

_Mensagem fora desse horário é respondida no próximo dia útil_ 🫂$k$, updated_at = now()
 where chave = 'horario' and md5(resposta) = '007547043b1200712e22e1c05cb1e3d8';

update public.kb_respostas set resposta = $k$*Limpar a lente* 🧽

Antes de gravar, limpa a lente com um paninho macio (de óculos ou camiseta de algodão).

• Marca de dedo deixa a imagem embaçada e com brilho estourado
• Evita papel e álcool$k$, updated_at = now()
 where chave = 'limpar_lente' and md5(resposta) = '9740583d93ea7343cd08c67cd690f164';

update public.kb_respostas set resposta = $k$*Login no Instagram* 🔐

A equipe sempre avisa antes de entrar na sua conta.

⚠️ Se chegou uma notificação de login que você não esperava, me avisa aqui que eu passo pra equipe na hora 🫂$k$, updated_at = now()
 where chave = 'login_instagram' and md5(resposta) = '5c4e6e5e2015f38ad9bf89dce4ec3f3f';

update public.kb_respostas set resposta = $k$*Luz natural* ☀️

• Grava de frente pra janela ou com a luz batendo de lado
• Contraluz (janela ou sol atrás) escurece o assunto e estoura o fundo
• No ambiente, acende as luzes e abre as cortinas
• Evita o sol forte do meio-dia$k$, updated_at = now()
 where chave = 'luz_natural' and md5(resposta) = '3e68faad5758fcd0447eb7a6da005163';

update public.kb_respostas set resposta = $k$*Post extra* 📌

Post extra ou fora do calendário é ampliação de escopo, então *orçamos à parte* 💌$k$, updated_at = now()
 where chave = 'post_extra' and md5(resposta) = 'ef30cec2a200dd90060276bd2095f3d7';

update public.kb_respostas set resposta = $k$*Prazos de entrega* ⏱️

• Vídeo e foto: até *7 dias úteis* depois da captação
• Arte e design: até *10 dias úteis* depois de recebermos todas as informações 💫$k$, updated_at = now()
 where chave = 'prazos' and md5(resposta) = 'bc608d086b9463e6f69379d102a28a51';

update public.kb_respostas set resposta = $k$*Raio de cobertura* 📍

• Praia Grande, Santos e São Vicente: *sem custo*, com até 2 locais por diária
• Outras cidades: só com acordo de custo

_O deslocamento entre obras no mesmo dia é com o transporte do cliente._$k$, updated_at = now()
 where chave = 'raio' and md5(resposta) = 'b51975671dd38b521a9080fe45127e2a';

update public.kb_respostas set resposta = $k$*Recesso de fim de ano* 🎄

📅 De *21/12/2026 a 03/01/2027*. A gente volta na segunda, *04/01/2027* 💫

• Nesse período não tem captação nem stories
• A equipe não atende, mas eu continuo aqui pra dúvidas
• Os posts de feed já ficam agendados
• O material enviado no recesso é produzido a partir do retorno

_O recesso não tem desconto nem reposição._$k$, updated_at = now()
 where chave = 'recesso' and md5(resposta) = 'a27606b7223fddaad205f3b61c105c9c';

update public.kb_respostas set resposta = $k$*Remarcar ou cancelar a diária* 🔁

• Com *menos de 48h*: a diária é perdida
• Com *mais de 48h*: depende da agenda e não dá pra garantir no mesmo mês

_Diária que cai em feriado não é reposta._$k$, updated_at = now()
 where chave = 'remarcar_diaria' and md5(resposta) = '3bb4f2621c27b6269a29e8744581c2f3';

update public.kb_respostas set resposta = $k$*Resultados* 📈

A gente cuida da estratégia e do conteúdo com todo o carinho, mas não garante número de seguidores nem vendas 💫$k$, updated_at = now()
 where chave = 'resultados' and md5(resposta) = '5ee2fb6793d00f6f269220eaf788ab9b';

update public.kb_respostas set resposta = $k$*Revisões* ✏️

• Cada material tem até *2 revisões*
• Os ajustes vão juntos, numa mensagem só

_Mudança de conceito ou regravação já é um serviço novo._$k$, updated_at = now()
 where chave = 'revisoes' and md5(resposta) = '902802042ae28bb521e91ce184093f16';

update public.kb_respostas set resposta = $k$*2ª via e Pix* 🧾

A 2ª via do boleto e o Pix eu mando por aqui só para o *responsável do contrato* 💌

É só tocar em *Financeiro* no menu.$k$, updated_at = now()
 where chave = 'segunda_via' and md5(resposta) = 'dda53587815a42976a9d26c56bdb7d09';

update public.kb_respostas set resposta = $k$*Stories* 📲

• Plano 01: não tem stories
• Plano 02: stories diários, até *4 por dia*, com acompanhamento e repost do que você manda pra gente
• Plano 03: stories diários com curadoria, até *10 por dia* 💫$k$, updated_at = now()
 where chave = 'stories' and md5(resposta) = '57de0927ee15f37c91bc9190010605de';

update public.kb_respostas set resposta = $k$*Tráfego pago e outras redes* 📣

Ficam fora do plano e só entram por *aditivo*.

_A verba de anúncio é sempre do cliente_ 💌$k$, updated_at = now()
 where chave = 'trafego' and md5(resposta) = '98f31a6020d76ff39089660adb127759';

update public.kb_respostas set resposta = $k$*Trello* 📋

O feed é organizado no Trello: cada post tem um card.

• *Aprovar:* comenta "aprovado" no card em até *48h*
• *Pedir ajuste:* comenta no card o que mudar

_Se não tiver acesso, me avisa que eu peço pra equipe liberar_ 💌$k$, updated_at = now()
 where chave = 'trello' and md5(resposta) = '3cd7019590b270edc1da8866ff234fb8';

update public.kb_respostas set resposta = $k$*Studio Pulga* 💫

A gente produz conteúdo para arquitetura, interiores, construtoras e lojas do setor:
• Captação de foto e vídeo
• Edição
• Gestão do Instagram
• Direção criativa

📍 Baixada Santista e São Paulo.

Trabalhamos com planos mensais, e os valores a gente combina numa conversa, de acordo com o que você precisa.$k$, updated_at = now()
 where chave = 'visitante_sobre' and md5(resposta) = '76ec641abe21af5c62572d53eae1ed11';
