// api/_kbformatado.js — textos da Base de respostas no padrão do WhatsApp (tom da Ju, minúsculas): 1ª linha emoji + *título*,
// linha em branco, blocos curtos, tópicos "• ", passos "1. ". Fonte do SQL db/2026-12-17_kb_formatacao_2.sql e da prévia (#previa).
// Mesmo conteúdo de antes, só a forma. Exceção pedida pelo Isaque: a diária não cita mais o valor da hora adicional.
// O bot no dia a dia usa sempre o que está no banco (kb_respostas), não este arquivo.
const REVISOES = '✏️ *revisões*\n\n• cada material tem até *2 revisões*\n• manda os ajustes *juntos numa mensagem só*, com o minuto e o que mudar (ex.: _"0:12 trocar a música"_)\n• mudança de conceito ou regravação já é um *serviço novo*';
const APROVACAO = '✅ *aprovação*\n\n• *feed:* comenta *"aprovado"* no card do Trello, em até *48h*\n• sem resposta, o studio pode não publicar\n• *stories:* podem ser aprovados aqui no whatsapp 🫂';
export const KB_FORMATADO = {
  diaria: '📸 *diária de captação*\n\na diária tem *data fixa no mês*:\n• *plano 01:* 1 diária de até *2h* (até 3 conteúdos de 1 min)\n• *plano 02:* 1 diária de até *3h*\n• *plano 03:* *2 diárias* de até *3h*\n\n⏱️ tem *tolerância de 20 min*. passou disso, entra hora adicional, conforme o contrato 💫',
  recesso: '🎄 *recesso de fim de ano*\n\n📅 *de 21/12/2026 a 03/01/2027*\na gente volta na *segunda, 04/01/2027* 💫\n\nnesse período:\n• sem captação e sem stories\n• a equipe não atende, mas eu continuo aqui pra dúvidas\n• posts de feed já ficam agendados\n• material enviado no recesso é produzido a partir do retorno\n\n_o recesso não tem desconto nem reposição._',
  feriados: '📆 *feriados e prazos*\n\n• feriados e fins de semana: *sem atendimento*\n• conteúdo para essas datas: enviar com *5 dias úteis* de antecedência 💌',
  horario: '🕘 *horário de atendimento*\n\n• *segunda a sexta, das 9h às 18h*\n• fora desse horário, a gente responde no próximo dia útil 🫂',
  prazos: '⏳ *prazos de entrega*\n\n• *vídeo e foto:* até *7 dias úteis* depois da captação\n• *arte e design:* até *10 dias úteis* depois de recebermos todas as informações 💫',
  revisoes: REVISOES,
  alteracao_video: REVISOES,
  stories: '📲 *stories*\n\n• *plano 01:* não inclui stories\n• *plano 02:* diários, até *4 por dia*, com acompanhamento e repost do que você manda\n• *plano 03:* diários com curadoria, até *10 por dia*; eventos e viagens contam como até *2 possibilidades por mês*\n\n_a gente publica o que você envia: sem material, sem obrigação de postar no dia._',
  remarcar_diaria: '🔄 *remarcar ou cancelar diária*\n\n• *menos de 48h:* a diária é perdida\n• *mais de 48h:* depende da agenda, sem garantia no mesmo mês\n• diária que cai em *feriado* não é reposta',
  atraso_pagamento: '🔴 *pagamento em atraso*\n\n• multa de *2%* + juros de *1% ao mês*\n• depois de *5 dias*, os serviços podem ser *pausados*\n\ncobrança e boleto eu só trato com o responsável do contrato 🫂',
  aprovacao: APROVACAO,
  trello: APROVACAO,
  enviar_material: '📎 *como enviar material*\n\nmanda aqui no suporte, sempre como *DOCUMENTO* (assim não perde qualidade) 💫\n\n📱 *iPhone*\n1. toca no +\n2. documento\n3. escolher foto ou vídeo\n4. seleciona e envia\n\n🤖 *Android*\n1. toca no clipe 📎\n2. documento\n3. procurar outros documentos\n4. galeria (ou imagens/vídeos)\n5. seleciona e envia\n\n📝 *os 4 dados*\n1. onde (obra e cidade)\n2. o que foi feito\n3. quem (arquiteto e @)\n4. se pode marcar',
  camera_iphone: '📱 *câmera do iPhone*\n\nsão 5 passos:\n1. abre os ajustes e toca em câmera\n2. toca em gravação de vídeo\n3. escolhe *4K a 30 fps* (ou a maior resolução da lista)\n4. deixa o *vídeo HDR desligado*\n5. volta pra tela câmera e liga a *grade*\n\ndepois é gravar na *vertical (9:16)*, no modo vídeo, com a lente *1x* 💫',
  camera_android: '📱 *câmera do Android*\n\n_os nomes mudam um pouco de marca pra marca._\n\n1. câmera > engrenagem > tamanho do vídeo: *4K (UHD) a 30 fps*\n2. liga as linhas de *grade*\n3. deixa o *vídeo HDR / HDR10+ desligado*\n4. grava na *vertical (9:16)*, no modo vídeo, com a lente *1x*',
  arquivos_brutos: '🗂️ *arquivos brutos e encerramento*\n\n• os arquivos brutos *não são entregues*\n• no encerramento, o material editado fica num drive organizado, disponível por *5 dias corridos* depois do envio do link',
  cancelamento: '🫂 *cancelamento*\n\n• precisa de aviso de *30 dias*\n• multa de *30% dos meses restantes* (20% na renovação)\n\nesse assunto é com a equipe, já avisei por aqui 🫂',
  drone: '🚁 *drone*\n\ndrone é só no *plano 03* ou contratado à parte 💫',
  artes: '🎨 *artes e design gráfico*\n\n• *planos 02 e 03:* datas comemorativas, feriados e aniversários são conteúdo temático e já estão inclusos\n• *plano 01:* não tem artes\n• *design gráfico* (convite, vaga, placa, folder e impresso): incluso só no *plano 03*; nos outros planos, orçamos à parte 💌',
  raio: '📍 *raio de cobertura*\n\n• *praia grande, santos e são vicente:* sem custo, com até *2 locais por diária*\n• outras cidades: só com acordo de custo\n• deslocamento entre obras no mesmo dia é com o transporte do cliente',
  resultados: '📈 *resultados*\n\na gente cuida da estratégia e do conteúdo com todo o carinho, mas *não garante* número de seguidores nem vendas 💫',
  trafego: '📣 *tráfego pago e outras redes*\n\n• ficam fora do plano e só entram por *aditivo*\n• a verba de anúncio é sempre do cliente 💌',
  post_extra: '📌 *post extra*\n\npost extra ou fora do calendário é ampliação de escopo, então *orçamos à parte* 💌',
  diaria_adicional: '➕ *diária adicional*\n\ndiária adicional ou gravação fora da data combinada:\n• é *cobrada à parte*\n• precisa ser pedida com *72h* de antecedência\n• depende da agenda 💫',
  equipe_cliente: '🫂 *o que a equipe do cliente pode pedir*\n\npode falar comigo sobre:\n• gravação\n• envio de material\n• aprovação de stories\n• prazos e dúvidas do plano\n\n_financeiro, boleto, contrato e cancelamento são só com o responsável do contrato._',
  login_instagram: '🔐 *login no instagram*\n\na equipe *sempre avisa antes* de entrar na sua conta.\n\nse chegou uma notificação de login que você não esperava, me avisa aqui que eu passo pra equipe *na hora* 🫂',
  segunda_via: '🧾 *2ª via e pix*\n\na 2ª via do boleto e o pix eu mando por aqui só para o *responsável do contrato* 💌\n\né só tocar em *financeiro* no menu.',
  audio_microfone: '🎙️ *áudio limpinho*\n\n• fala perto do celular (de *um palmo a um braço*)\n• lugar sem eco e sem barulho (ar-condicionado, obra, rua)\n• microfone de *lapela* ajuda muito\n• grava *5 segundos de teste* e escuta antes de gravar tudo',
  luz_natural: '☀️ *luz natural*\n\n• grava *de frente pra janela* ou com a luz batendo de lado\n• contraluz (janela ou sol atrás) escurece o assunto e estoura o fundo\n• no ambiente, acende as luzes e abre as cortinas\n• evita o *sol forte do meio-dia*',
  estabilidade: '🤳 *imagem firme*\n\n• segura com as *duas mãos*, cotovelos colados no corpo, e anda devagar\n• se tiver, usa *tripé ou estabilizador* (gimbal)\n• nada de zoom gravando: prefere *chegar mais perto*',
  limpar_lente: '🧽 *limpar a lente*\n\nantes de gravar, limpa a lente com um *paninho macio* (de óculos ou camiseta de algodão).\n\n• marca de dedo deixa a imagem embaçada e com brilho estourado\n• evita papel e álcool',
  visitante_sobre: '💫 *studio pulga*\n\na gente produz conteúdo para arquitetura, interiores, construtoras e lojas do setor:\n• captação de foto e vídeo\n• edição\n• gestão do instagram\n• direção criativa\n\n📍 na *baixada santista* e em *são paulo*.\n\ntrabalhamos com *planos mensais*, e os valores a gente combina numa conversa, de acordo com o que você precisa.',
  dicas_gravacao: '🎬 *dicas rapidinhas pra gravar bem*\n\n• celular na *vertical (9:16)* e lente limpa\n• luz natural de frente ou de lado, nunca atrás\n• segura firme com as *duas mãos* e mexe devagar\n• fala pertinho do celular, em lugar sem eco\n• takes de *5 a 30 segundos*, com 2 segundos parado no começo e no fim\n\n_quer o passo a passo da câmera? é só pedir_ 💫',
};
// palavras-chave ajustadas para os conflitos (o resto fica como está no banco)
export const KB_PALAVRAS = {
  horario: ['horario', 'que horas', 'atendimento', 'demora pra responder', 'demora para responder', 'demoram pra responder', 'responde'],
  prazos: ['prazo', 'quando fica pronto', 'entrega', 'quanto tempo', 'quanto demora', 'demora pra ficar pronto', 'demora', 'pronto'],
  alteracao_video: ['alteração', 'alteracao', 'alterar', 'ajuste', 'mudar o vídeo', 'trocar', 'alterar o video', 'mudar o video', 'editar o video'],
};
