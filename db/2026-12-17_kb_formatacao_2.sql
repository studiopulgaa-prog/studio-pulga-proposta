-- 2026-12-17 — Base de respostas (kb_respostas), revisão 2: padrão do WhatsApp no tom da Ju (minúsculas).
-- 1ª linha emoji + *título*, linha em branco, blocos curtos, tópicos "• ", passos "1. ". MESMO conteúdo de antes, só a forma,
-- com estas exceções pedidas pelo Isaque:
--   • diaria: sai o valor da hora extra ("R$ 140 por hora iniciada" vira "entra hora adicional, conforme o contrato")
--   • stories: plano 03 ganha "eventos e viagens contam como até 2 possibilidades por mês" e a observação "a gente publica o que você envia"
--   • revisoes = alteracao_video (mesmo texto) e aprovacao = trello (mesmo texto)
--   • camera_iphone: 5 passos, igual ao passo a passo com prints
--   • palavras-chave: "quanto demora" vai para prazos; horario só com "demora pra responder"; "alterar o vídeo" vai para alteracao_video
-- arquivos_brutos e cancelamento: só a forma (o conteúdo ainda vai ser decidido).
-- Seguro e idempotente:
--   1) guarda uma cópia dos textos e palavras atuais em kb_respostas_backup_20261217 (só na 1ª vez; RLS ligado, sem acesso pelo navegador);
--   2) cada UPDATE só troca se o texto ainda for EXATAMENTE o de 17/12 (conferido pelo md5). Texto editado depois fica como está.
-- Não apaga nada. Reversão: db/2026-12-17_kb_formatacao_2_REVERSAO.sql (volta pela cópia).

create table if not exists public.kb_respostas_backup_20261217 as
  select chave, resposta, palavras, now() as copiado_em from public.kb_respostas;
alter table public.kb_respostas_backup_20261217 enable row level security;

update public.kb_respostas set resposta = $k$✏️ *revisões*

• cada material tem até *2 revisões*
• manda os ajustes *juntos numa mensagem só*, com o minuto e o que mudar (ex.: _"0:12 trocar a música"_)
• mudança de conceito ou regravação já é um *serviço novo*$k$, updated_at = now()
 where chave = 'alteracao_video' and md5(resposta) = '4118f790a02b7d6ba6975760e716121f';

update public.kb_respostas set resposta = $k$✅ *aprovação*

• *feed:* comenta *"aprovado"* no card do Trello, em até *48h*
• sem resposta, o studio pode não publicar
• *stories:* podem ser aprovados aqui no whatsapp 🫂$k$, updated_at = now()
 where chave = 'aprovacao' and md5(resposta) = '02edb4954011ac91c8798fb4811120b3';

update public.kb_respostas set resposta = $k$🗂️ *arquivos brutos e encerramento*

• os arquivos brutos *não são entregues*
• no encerramento, o material editado fica num drive organizado, disponível por *5 dias corridos* depois do envio do link$k$, updated_at = now()
 where chave = 'arquivos_brutos' and md5(resposta) = '122b8004e65573d8b4d8724a1b52a08b';

update public.kb_respostas set resposta = $k$🎨 *artes e design gráfico*

• *planos 02 e 03:* datas comemorativas, feriados e aniversários são conteúdo temático e já estão inclusos
• *plano 01:* não tem artes
• *design gráfico* (convite, vaga, placa, folder e impresso): incluso só no *plano 03*; nos outros planos, orçamos à parte 💌$k$, updated_at = now()
 where chave = 'artes' and md5(resposta) = 'f303a1042f11b32547b6939dd27feb37';

update public.kb_respostas set resposta = $k$🔴 *pagamento em atraso*

• multa de *2%* + juros de *1% ao mês*
• depois de *5 dias*, os serviços podem ser *pausados*

cobrança e boleto eu só trato com o responsável do contrato 🫂$k$, updated_at = now()
 where chave = 'atraso_pagamento' and md5(resposta) = 'ba8b5d02012b43a50f1b50a833131efb';

update public.kb_respostas set resposta = $k$🎙️ *áudio limpinho*

• fala perto do celular (de *um palmo a um braço*)
• lugar sem eco e sem barulho (ar-condicionado, obra, rua)
• microfone de *lapela* ajuda muito
• grava *5 segundos de teste* e escuta antes de gravar tudo$k$, updated_at = now()
 where chave = 'audio_microfone' and md5(resposta) = 'e9003e5fbae1151084e88fdf1d2bca2a';

update public.kb_respostas set resposta = $k$📱 *câmera do Android*

_os nomes mudam um pouco de marca pra marca._

1. câmera > engrenagem > tamanho do vídeo: *4K (UHD) a 30 fps*
2. liga as linhas de *grade*
3. deixa o *vídeo HDR / HDR10+ desligado*
4. grava na *vertical (9:16)*, no modo vídeo, com a lente *1x*$k$, updated_at = now()
 where chave = 'camera_android' and md5(resposta) = '1ef498f8e73595590ff6ad5e066fe683';

update public.kb_respostas set resposta = $k$📱 *câmera do iPhone*

são 5 passos:
1. abre os ajustes e toca em câmera
2. toca em gravação de vídeo
3. escolhe *4K a 30 fps* (ou a maior resolução da lista)
4. deixa o *vídeo HDR desligado*
5. volta pra tela câmera e liga a *grade*

depois é gravar na *vertical (9:16)*, no modo vídeo, com a lente *1x* 💫$k$, updated_at = now()
 where chave = 'camera_iphone' and md5(resposta) = '34cc3120725b393f3a6378770739ea18';

update public.kb_respostas set resposta = $k$🫂 *cancelamento*

• precisa de aviso de *30 dias*
• multa de *30% dos meses restantes* (20% na renovação)

esse assunto é com a equipe, já avisei por aqui 🫂$k$, updated_at = now()
 where chave = 'cancelamento' and md5(resposta) = '8ba68888ff7f4eef0495aa41fe57611f';

update public.kb_respostas set resposta = $k$📸 *diária de captação*

a diária tem *data fixa no mês*:
• *plano 01:* 1 diária de até *2h* (até 3 conteúdos de 1 min)
• *plano 02:* 1 diária de até *3h*
• *plano 03:* *2 diárias* de até *3h*

⏱️ tem *tolerância de 20 min*. passou disso, entra hora adicional, conforme o contrato 💫$k$, updated_at = now()
 where chave = 'diaria' and md5(resposta) = '2a08c4bb42451238b22e71d2ff5eca3d';

update public.kb_respostas set resposta = $k$➕ *diária adicional*

diária adicional ou gravação fora da data combinada:
• é *cobrada à parte*
• precisa ser pedida com *72h* de antecedência
• depende da agenda 💫$k$, updated_at = now()
 where chave = 'diaria_adicional' and md5(resposta) = '1809730db053c51fc8d90c3d633332a8';

update public.kb_respostas set resposta = $k$🎬 *dicas rapidinhas pra gravar bem*

• celular na *vertical (9:16)* e lente limpa
• luz natural de frente ou de lado, nunca atrás
• segura firme com as *duas mãos* e mexe devagar
• fala pertinho do celular, em lugar sem eco
• takes de *5 a 30 segundos*, com 2 segundos parado no começo e no fim

_quer o passo a passo da câmera? é só pedir_ 💫$k$, updated_at = now()
 where chave = 'dicas_gravacao' and md5(resposta) = 'b6216e9c4b409f9ca282600d36845142';

update public.kb_respostas set resposta = $k$🚁 *drone*

drone é só no *plano 03* ou contratado à parte 💫$k$, updated_at = now()
 where chave = 'drone' and md5(resposta) = '0b38b41d2296fae7c784389026b795f3';

update public.kb_respostas set resposta = $k$📎 *como enviar material*

manda aqui no suporte, sempre como *DOCUMENTO* (assim não perde qualidade) 💫

📱 *iPhone*
1. toca no +
2. documento
3. escolher foto ou vídeo
4. seleciona e envia

🤖 *Android*
1. toca no clipe 📎
2. documento
3. procurar outros documentos
4. galeria (ou imagens/vídeos)
5. seleciona e envia

📝 *os 4 dados*
1. onde (obra e cidade)
2. o que foi feito
3. quem (arquiteto e @)
4. se pode marcar$k$, updated_at = now()
 where chave = 'enviar_material' and md5(resposta) = '55c04d845eb1c1b9e8bdd46e254f71ba';

update public.kb_respostas set resposta = $k$🫂 *o que a equipe do cliente pode pedir*

pode falar comigo sobre:
• gravação
• envio de material
• aprovação de stories
• prazos e dúvidas do plano

_financeiro, boleto, contrato e cancelamento são só com o responsável do contrato._$k$, updated_at = now()
 where chave = 'equipe_cliente' and md5(resposta) = '98b7050f1130c0834abeb581f92f8b6f';

update public.kb_respostas set resposta = $k$🤳 *imagem firme*

• segura com as *duas mãos*, cotovelos colados no corpo, e anda devagar
• se tiver, usa *tripé ou estabilizador* (gimbal)
• nada de zoom gravando: prefere *chegar mais perto*$k$, updated_at = now()
 where chave = 'estabilidade' and md5(resposta) = '82566029abd2ae7349baffa020424996';

update public.kb_respostas set resposta = $k$📆 *feriados e prazos*

• feriados e fins de semana: *sem atendimento*
• conteúdo para essas datas: enviar com *5 dias úteis* de antecedência 💌$k$, updated_at = now()
 where chave = 'feriados' and md5(resposta) = '9dcf536721d7a4197def9265398dac6c';

update public.kb_respostas set resposta = $k$🕘 *horário de atendimento*

• *segunda a sexta, das 9h às 18h*
• fora desse horário, a gente responde no próximo dia útil 🫂$k$, updated_at = now()
 where chave = 'horario' and md5(resposta) = '007547043b1200712e22e1c05cb1e3d8';

update public.kb_respostas set resposta = $k$🧽 *limpar a lente*

antes de gravar, limpa a lente com um *paninho macio* (de óculos ou camiseta de algodão).

• marca de dedo deixa a imagem embaçada e com brilho estourado
• evita papel e álcool$k$, updated_at = now()
 where chave = 'limpar_lente' and md5(resposta) = '9740583d93ea7343cd08c67cd690f164';

update public.kb_respostas set resposta = $k$🔐 *login no instagram*

a equipe *sempre avisa antes* de entrar na sua conta.

se chegou uma notificação de login que você não esperava, me avisa aqui que eu passo pra equipe *na hora* 🫂$k$, updated_at = now()
 where chave = 'login_instagram' and md5(resposta) = '5c4e6e5e2015f38ad9bf89dce4ec3f3f';

update public.kb_respostas set resposta = $k$☀️ *luz natural*

• grava *de frente pra janela* ou com a luz batendo de lado
• contraluz (janela ou sol atrás) escurece o assunto e estoura o fundo
• no ambiente, acende as luzes e abre as cortinas
• evita o *sol forte do meio-dia*$k$, updated_at = now()
 where chave = 'luz_natural' and md5(resposta) = '3e68faad5758fcd0447eb7a6da005163';

update public.kb_respostas set resposta = $k$📌 *post extra*

post extra ou fora do calendário é ampliação de escopo, então *orçamos à parte* 💌$k$, updated_at = now()
 where chave = 'post_extra' and md5(resposta) = 'ef30cec2a200dd90060276bd2095f3d7';

update public.kb_respostas set resposta = $k$⏳ *prazos de entrega*

• *vídeo e foto:* até *7 dias úteis* depois da captação
• *arte e design:* até *10 dias úteis* depois de recebermos todas as informações 💫$k$, updated_at = now()
 where chave = 'prazos' and md5(resposta) = 'bc608d086b9463e6f69379d102a28a51';

update public.kb_respostas set resposta = $k$📍 *raio de cobertura*

• *praia grande, santos e são vicente:* sem custo, com até *2 locais por diária*
• outras cidades: só com acordo de custo
• deslocamento entre obras no mesmo dia é com o transporte do cliente$k$, updated_at = now()
 where chave = 'raio' and md5(resposta) = 'b51975671dd38b521a9080fe45127e2a';

update public.kb_respostas set resposta = $k$🎄 *recesso de fim de ano*

📅 *de 21/12/2026 a 03/01/2027*
a gente volta na *segunda, 04/01/2027* 💫

nesse período:
• sem captação e sem stories
• a equipe não atende, mas eu continuo aqui pra dúvidas
• posts de feed já ficam agendados
• material enviado no recesso é produzido a partir do retorno

_o recesso não tem desconto nem reposição._$k$, updated_at = now()
 where chave = 'recesso' and md5(resposta) = 'a27606b7223fddaad205f3b61c105c9c';

update public.kb_respostas set resposta = $k$🔄 *remarcar ou cancelar diária*

• *menos de 48h:* a diária é perdida
• *mais de 48h:* depende da agenda, sem garantia no mesmo mês
• diária que cai em *feriado* não é reposta$k$, updated_at = now()
 where chave = 'remarcar_diaria' and md5(resposta) = '3bb4f2621c27b6269a29e8744581c2f3';

update public.kb_respostas set resposta = $k$📈 *resultados*

a gente cuida da estratégia e do conteúdo com todo o carinho, mas *não garante* número de seguidores nem vendas 💫$k$, updated_at = now()
 where chave = 'resultados' and md5(resposta) = '5ee2fb6793d00f6f269220eaf788ab9b';

update public.kb_respostas set resposta = $k$✏️ *revisões*

• cada material tem até *2 revisões*
• manda os ajustes *juntos numa mensagem só*, com o minuto e o que mudar (ex.: _"0:12 trocar a música"_)
• mudança de conceito ou regravação já é um *serviço novo*$k$, updated_at = now()
 where chave = 'revisoes' and md5(resposta) = '902802042ae28bb521e91ce184093f16';

update public.kb_respostas set resposta = $k$🧾 *2ª via e pix*

a 2ª via do boleto e o pix eu mando por aqui só para o *responsável do contrato* 💌

é só tocar em *financeiro* no menu.$k$, updated_at = now()
 where chave = 'segunda_via' and md5(resposta) = 'dda53587815a42976a9d26c56bdb7d09';

update public.kb_respostas set resposta = $k$📲 *stories*

• *plano 01:* não inclui stories
• *plano 02:* diários, até *4 por dia*, com acompanhamento e repost do que você manda
• *plano 03:* diários com curadoria, até *10 por dia*; eventos e viagens contam como até *2 possibilidades por mês*

_a gente publica o que você envia: sem material, sem obrigação de postar no dia._$k$, updated_at = now()
 where chave = 'stories' and md5(resposta) = '57de0927ee15f37c91bc9190010605de';

update public.kb_respostas set resposta = $k$📣 *tráfego pago e outras redes*

• ficam fora do plano e só entram por *aditivo*
• a verba de anúncio é sempre do cliente 💌$k$, updated_at = now()
 where chave = 'trafego' and md5(resposta) = '98f31a6020d76ff39089660adb127759';

update public.kb_respostas set resposta = $k$✅ *aprovação*

• *feed:* comenta *"aprovado"* no card do Trello, em até *48h*
• sem resposta, o studio pode não publicar
• *stories:* podem ser aprovados aqui no whatsapp 🫂$k$, updated_at = now()
 where chave = 'trello' and md5(resposta) = '3cd7019590b270edc1da8866ff234fb8';

update public.kb_respostas set resposta = $k$💫 *studio pulga*

a gente produz conteúdo para arquitetura, interiores, construtoras e lojas do setor:
• captação de foto e vídeo
• edição
• gestão do instagram
• direção criativa

📍 na *baixada santista* e em *são paulo*.

trabalhamos com *planos mensais*, e os valores a gente combina numa conversa, de acordo com o que você precisa.$k$, updated_at = now()
 where chave = 'visitante_sobre' and md5(resposta) = '76ec641abe21af5c62572d53eae1ed11';

-- palavras-chave (conflito "demora": horario x prazos)
update public.kb_respostas set palavras = '["horario","que horas","atendimento","demora pra responder","demora para responder","demoram pra responder","responde"]'::jsonb, updated_at = now()
 where chave = 'horario' and palavras = '["horario","que horas","atendimento","responde","demora"]'::jsonb;
update public.kb_respostas set palavras = '["prazo","quando fica pronto","entrega","quanto tempo","quanto demora","demora pra ficar pronto","demora","pronto"]'::jsonb, updated_at = now()
 where chave = 'prazos' and palavras = '["prazo","quando fica pronto","entrega","quanto tempo","demora","pronto"]'::jsonb;
update public.kb_respostas set palavras = '["alteração","alteracao","alterar","ajuste","mudar o vídeo","trocar","alterar o video","mudar o video","editar o video"]'::jsonb, updated_at = now()
 where chave = 'alteracao_video' and palavras = '["alteração","alteracao","alterar","ajuste","mudar o vídeo","trocar"]'::jsonb;
