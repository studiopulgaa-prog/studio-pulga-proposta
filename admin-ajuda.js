// admin-ajuda.js — aba "Ajuda" do Studio OS: tutorial de cada tela (conteúdo fixo, escrito a partir do código real).
// REGRA: toda mudança em uma tela deve atualizar o tópico correspondente aqui.
// Formato dos textos: só texto; **negrito** marca o nome exato de botões e campos. Tudo entra na tela por textContent.
// Item com perfil: {t: 'texto', p: 'isaque'} aparece só para o Isaque. Tópico com p: 'isaque' idem.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function E(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function B(c, x, f, rot) { var b = E('button', c, x); b.type = 'button'; if (f) b.addEventListener('click', f); if (rot) b.setAttribute('aria-label', rot); return b; }
  function limpa(el) { while (el && el.firstChild) el.removeChild(el.firstChild); return el; }
  var EU = function () { return window.SP_USUARIO === 'ju' ? 'ju' : 'isaque'; };
  var I = function (t) { return {t: t, p: 'isaque'}; };   // linha só do Isaque

  // ===================== CONTEÚDO =====================
  // editor de itens Incluso / Não incluso (o mesmo na Nova proposta, nos Padrões e no Cardápio)
  var ITENS = {t: 'Editar os itens (Incluso / Não incluso)', passos: [
    'Os itens aparecem em lista: **Incluso** e **Não incluso** lado a lado no computador, uma embaixo da outra no celular.',
    'Para mudar a ordem, arraste o item pela alça **⋮⋮** (à esquerda). Uma linha mostra onde ele vai cair. No celular, segure a alça por um instante antes de arrastar.',
    'Para mover entre **Incluso** e **Não incluso**, arraste pela alça e solte na outra coluna.',
    'Pelo teclado: com a alça selecionada, as setas ↑ ↓ mudam a ordem e ← → trocam de coluna.',
    'Lápis: edita o texto na própria linha (até 120 caracteres). Enter ou clicar fora salva; Esc cancela.',
    '× remove o item. Para incluir, escreva em **Adicionar em "incluso"…** (ou "não incluso") e toque em +.',
    'Toque no texto para ocultar o item desta proposta sem apagar (fica esmaecido e riscado). Toque de novo para mostrar.']};
  var T = [
    {id: 'primeiros', titulo: 'Primeiros passos', tela: 'inicio', ir: 'Ir para o Início',
      resumo: 'Como entrar, se achar no menu e encontrar qualquer coisa rápido.',
      serve: 'O Studio OS é o painel do Studio Pulga: propostas, clientes, atendimento do WhatsApp, financeiro e textos num lugar só. Cada pessoa entra com a própria senha e vê só as telas do seu perfil.',
      blocos: [
        {t: 'Entrar', passos: [
          'Abra proposta.studiopulga.com.br/admin.html.',
          'Digite a sua senha no campo **Senha**.',
          'Se o aparelho é só seu, marque **Manter conectado neste aparelho (30 dias)**.',
          'Toque em **Entrar**. O sistema reconhece quem é você pela senha.']},
        {t: 'Andar pelo painel', passos: [
          'No computador, o menu fica na lateral: **Início**, **Atendimento**, **Comercial**, **Clientes** e, para o Isaque, **Financeiro**, **Conteúdo**, **E-mails** e **Ajustes**. Embaixo aparece "Conectado como" com o seu nome.',
          'No celular, o menu fica embaixo: **Início**, **Atendimento**, **Comercial**, **Clientes** e **Mais**. Em **Mais** estão **Buscar**, **Nova proposta**, **Ajuda**, **Abrir o app de atendimento**, **Sair** e, para o Isaque, **Financeiro**, **Conteúdo**, **E-mails** e **Ajustes**.',
          'Para buscar cliente, proposta ou conversa: no computador aperte Ctrl+K (⌘K no Mac) ou clique em **Buscar**; no celular toque na lupa no topo. Digite 2 letras ou mais, use as setas e Enter para abrir.',
          'Em qualquer tela, o botão **?** no cabeçalho abre esta Ajuda no tópico daquela tela. No computador, a tecla ? também abre a Ajuda.']}
      ],
      dicas: ['A Ju vê Início, Atendimento, Comercial e Clientes. Financeiro, Conteúdo, E-mails e Ajustes são só do Isaque, e o servidor também bloqueia.',
        'Tudo o que você faz (mensagens, conversas assumidas, anotações) fica com o seu nome.'],
      cuidado: ['Em aparelho que não é seu, não marque "Manter conectado" e saia no fim (veja o tópico Segurança).']},

    {id: 'inicio', titulo: 'Início', tela: 'inicio',
      resumo: 'O resumo do dia: números do mês e o que precisa de ação agora.',
      serve: 'Mostra numa tela só o que pede atenção hoje: quem está esperando resposta, cobranças, propostas quentes e o que aconteceu por último.',
      blocos: [
        {t: 'Ler os números do topo', passos: [
          I('**Recebido no mês**: o que entrou no Asaas no mês, comparado com o mesmo período do mês anterior. Se houver meta, aparece a barra de progresso. Sem meta, toque em **definir meta** (vai para Ajustes).'),
          I('**Em aberto · atrasado**: total a receber e quanto já está atrasado.'),
          '**Propostas no mês**: quantas fecharam no mês, quantas estão ativas e abertas e a conversão.',
          '**Conversas aguardando**: conversas do WhatsApp esperando alguém da equipe.',
          'Toque em um número para ir direto para a tela dele.']},
        {t: 'Usar as filas', passos: [
          I('**Pendências de cadastro e plano** (só aparece quando há algo): "Confirme o plano de …", cliente criado como rascunho pelo contrato da Clicksign, pedido fora do plano, dúvida sobre o plano e **Dúvida de conteúdo** (ex.: "o vídeo do feed de hoje foi postado?") vindos do bot. Toque no texto para abrir a ficha (ou a conversa) e em **Resolvido** quando terminar.'),
          '**Pendências de cadastro** (só aparece quando há algo): clientes novos com itens do checklist em aberto (Asaas, Conta Azul, Clicksign, onboarding, grupo/Trello). Toque para abrir a ficha.',
          '**Precisam de resposta**: conversas esperando a equipe, com o tempo de espera. Toque para abrir a conversa.',
          I('**Cobranças**: vence hoje, atrasadas, aviso de pausa enviado (D+5) e clientes pausados. Toque para abrir a ficha do cliente.'),
          '**Propostas quentes**: abriram 2 vezes ou mais nos últimos 14 dias sem decidir, ou vencem hoje/amanhã. Toque para abrir a proposta.',
          '**Follow-up de propostas**: até 5 propostas com algo a fazer, primeiro as abertas nos últimos 14 dias e as que vencem em até 2 dias. Cada linha mostra o nome, há quantos dias foi a última ação e os botões **WhatsApp**, **Ainda não decidiu**, **Fechou** e **Perdida**. **Ver todos** mostra a lista completa.',
          'Propostas com mais de 30 dias sem ação ficam fechadas em **Antigas (N)** (toque para abrir). Com mais de 60 dias, vão sozinhas para **Arquivadas (N)**; **Restaurar** traz de volta para a lista.',
          'Cada fila mostra até 5 itens; **Ver todos** abre a lista completa.']}
      ],
      dicas: ['Itens parados há mais de 30 dias não aparecem aqui. Para vê-los, use o filtro **Antigas (+30 dias)** no Comercial.',
        '**Atividade recente** mostra o que clientes fizeram nas propostas, mensagens do WhatsApp e pagamentos, com o horário.']},

    {id: 'atend', titulo: 'Atendimento (WhatsApp)', tela: 'atend',
      resumo: 'Responder clientes, assumir conversas, notas internas, janela de 24h e o robô.',
      serve: 'Aqui chegam todas as mensagens do WhatsApp de suporte. O robô (IA e menu) responde sozinho; quando o cliente pede uma pessoa ou alguém da equipe assume, o robô fica quieto e vocês respondem por aqui.',
      blocos: [
        {t: 'Encontrar a conversa', passos: [
          'Abra **Atendimento**. As não lidas ficam em cima.',
          'Use os filtros: **Todas**, **Não lidas**, **Precisam de humano**, **Comigo** (as que você assumiu) e **Visitantes** (números que ainda não são clientes confirmados).',
          'Ou digite em **Buscar conversa** (nome, cliente ou final do telefone).',
          'A etiqueta mostra a situação: **Com a IA**, **Aguardando humano**, **Com a equipe**, **Visitante** ou **Resolvida**. Ao lado aparece quem está atendendo.']},
        {t: 'Responder', passos: [
          'Toque na conversa. No topo aparecem nome, cliente e se o número é **Verificado**.',
          'Embaixo, com **Mensagem** selecionado, escreva e toque em **Enviar** (no computador: Ctrl+Enter).',
          'Para textos prontos, toque em **Respostas rápidas** e escolha uma. Para mudar a lista, use o menu **⋯** › **Editar respostas rápidas**.',
          'Quando você responde, o robô fica em pausa nessa conversa pelas horas definidas em Ajustes (padrão 12 h) e a conversa passa a ser sua se ninguém tinha assumido. Se a conversa foi assumida, a pausa continua até **Resolver**.',
          'As mensagens escritas pela IA aparecem com a etiqueta **IA** ("IA resposta automática").']},
        {t: 'Assumir, devolver e resolver', passos: [
          '**Assumir**: a conversa passa para você e o robô (IA e menu) para de responder nela até você tocar em **Resolver** ou **Devolver p/ IA**. Use quando for cuidar do assunto.',
          '**Devolver p/ IA**: o robô volta a responder nessa conversa.',
          '**Resolver**: tira a conversa da lista **Todas** e devolve para a IA. Antes de resolver, se quiser registrar o que foi feito, escreva um **Comentário interno** (veja abaixo). Se o cliente escrever de novo, a conversa volta sozinha.',
          'Se a conversa está com outra pessoa, o botão aparece como "Assumir (está com …)".',
          '**Ficha** abre a ficha do cliente.']},
        {t: 'Comentário interno (nota que o cliente não vê)', passos: [
          'Na conversa, toque em **Comentário interno**.',
          'Escreva o recado para a equipe e toque em **Salvar**.',
          'O comentário aparece na conversa com fundo diferente e o nome de quem escreveu. Ele nunca é enviado ao cliente.']},
        {t: 'Janela de 24 horas e modelos', passos: [
          'O WhatsApp só deixa mandar texto livre até 24 h depois da última mensagem do cliente. Enquanto a janela está aberta, aparece "Janela aberta:" com o tempo que falta.',
          'Quando fecha, aparece "A janela de 24h fechou." Preencha o primeiro nome e o assunto e toque em **Enviar "retomar conversa"**. É um modelo aprovado pela Meta.',
          'Quando o cliente responder, a janela abre de novo e você volta a escrever normalmente.']},
        {t: 'Como o robô atende', passos: [
          'Visitante recebe o menu **Conhecer os planos**, **Já sou cliente** e **Falar com a equipe**.',
          'Em **Já sou cliente**, o robô pede o CPF ou CNPJ (aceita os dois e confere os dígitos). Se o documento estiver cadastrado, manda um código de 6 números para o **e-mail do responsável** (vale 10 minutos). O cliente digita o código no WhatsApp e o número fica confirmado.',
          'Quando o CPF/CNPJ existe, o robô mostra o e-mail do responsável mascarado (ex.: b****@d****.com.br) e diz "se não reconhece esse e-mail, fale com a equipe". Quando não existe, a resposta é neutra.',
          'Ele também oferece responder **AUTORIZAR**: o robô pergunta ao responsável pelo WhatsApp ("O número final XXXX quer entrar no suporte como equipe da [empresa]. Responda SIM ou NÃO"). **SIM** libera o número como equipe; **NÃO** recusa. O pedido vale 24 h, no máximo 3 por dia por número. Se não der para avisar o responsável (sem responsável verificado ou fora das 24 h sem o modelo aprovado), vira alerta para a equipe liberar pela ficha.',
          I('Para o aviso ao responsável funcionar fora das 24 h, crie o modelo **autorizar_equipe** em Ajustes › WhatsApp (Modelos de mensagem).'),
          'Número da **equipe do cliente** fala de gravação, envio de material, aprovação de stories, prazos e dúvidas do plano (sem valores). Financeiro, boletos, contrato, cancelamento e dados do responsável: o robô diz que só trata com o responsável e oferece chamar a equipe do studio.',
          '3 códigos errados bloqueiam o número por 24 h e a equipe é avisada. No máximo 3 códigos por dia por número. A confirmação vale 90 dias; depois o robô pede de novo.',
          'Cliente confirmado recebe o menu **Plano e conteúdo**, **Financeiro**, **Gravação**, **Enviar material**, **Recesso e feriados**, **Como trabalhamos** e **Falar com a equipe** (7 opções). As dicas ficam dentro de **Gravação › Dicas** (Câmera do iPhone, Achar o vídeo no rolo, Limpar a lente, Luz natural, Áudio e microfone, Estabilidade; com imagem quando ela existir em /img/suporte/). Em **Câmera do iPhone** o bot manda o passo a passo com 5 prints marcados (Câmera, Gravação de Vídeo, 4K a 30 fps ou a maior opção do aparelho, Vídeo HDR desligado, Grade ligada) e depois os botões **ver opcionais** (Estabilização Aprimorada, Bloquear Câmera, Nível e Preservar Ajustes) e **tudo certo**. Se o cliente perguntar como configurar o celular (melhor qualidade, resolução, 4K), o bot já manda esse passo a passo do iPhone. Só quem cita Android ou Samsung pelo nome recebe o texto camera_android da Base de respostas.',
          'Cada opção do menu (com um emoji na frente) abre um submenu com um item por assunto: **📋 Plano e conteúdo** (**O que inclui**, **Minhas entregas**, **Outra dúvida**), **🎥 Gravação** (**Agendar gravação**, **Remarcar gravação**, **Dicas**, **Manual e câmera** com os botões **iPhone** e **Android**), **📎 Enviar material** (**Como mandar**, **Os 4 dados**), **📅 Recesso e feriados** (**Recesso**, **Feriados e prazos**, **Horário**) e **💡 Como trabalhamos** (**Diária**, **Prazos**, **Revisões**, **Aprovação**, **Página completa**). Os textos vêm da Base de respostas.',
          'Formatação: tudo que o bot manda (menu, IA, Base de respostas, avisos e cobrança) passa por um formatador único: negrito do WhatsApp (asterisco simples, nunca duplo), tópicos com "• ", uma linha em branco entre blocos, tom da Ju (minúsculas), 1ª linha com emoji e título em negrito. Mensagem acima de ~700 caracteres sai em 2 ou 3, quebrada por blocos. O que a equipe digita no Atendimento sai como foi escrito.',
          'Prévia no celular: do número de teste (TESTE_WHATSAPP), mande **#previa** para ver o menu, a abertura da Gravação, diária, recesso, stories, atraso, aprovação, a resposta da hora extra e o alerta da equipe, ou **#previa regua** para ver todas as cobranças no formato novo. Nenhum outro número recebe.',
          'Termos de contrato: o bot NÃO cita item do contrato, encargos, porcentagens, valor de hora extra ou taxas, prazos com consequência, cancelamento, arquivos brutos, encerramento, desconto, reposição nem garantia (os contratos variam por cliente). Nesses assuntos ele responde "esse assunto depende do seu contrato, então vou passar pra equipe te responder", passa a conversa para a equipe e manda o alerta. Na Base de respostas, os temas com **Sempre passar para a equipe** ligado (cancelamento, arquivos brutos, pagamento em atraso, remarcar diária, diária adicional, prazos de entrega) seguem essa regra e não aparecem na página Como trabalhar.',
          'Plano V1: plano separado do plano 01 (1 captação de até 2h, 3 vídeos de até 1 min ou 4 de 30 s, edição simples com 1 ajuste). "Agendar gravação/diária" pede 2 ou 3 opções de dia e horário.',
          'Data de retorno da equipe: calculada na hora (segunda a sexta, 9h às 18h), pulando os feriados nacionais e os fechamentos de Ajustes (ex.: recesso de 21/12 a 03/01, volta 04/01). O alerta da equipe no formato novo (**alerta_equipe_v2**: cliente, pedido, plano, retorno até) só passa a ser usado depois que a Meta aprovar.',
          'Se a conversa foi passada para a equipe por um chamado automático e a equipe ainda não respondeu, o cliente continua podendo tocar no menu: o bot responde as opções. Com a conversa assumida no admin (ou depois que a equipe responde), o bot fica quieto.',
          '**Financeiro** (só o responsável) abre um submenu: **2ª via do boleto** (boletos em aberto com o link), **Pix copia e cola**, **Nota fiscal** (a nota do último pagamento) e **Mudar o vencimento** (dias 10 ou 20, passa para a equipe). O mesmo submenu aparece quando o responsável digita só "financeiro", "boleto", "pagamento", "pix" ou "2ª via".',
          'Contrato ou aditivo esperando a assinatura do cliente na Clicksign: o bot avisa o responsável na próxima conversa e manda o modelo **lembrete_assinatura** a cada 3 dias úteis (máximo 5; depois, alerta para a equipe). A Clicksign não informa o link de assinatura pela API: a mensagem diz que o link está no e-mail e o sistema pede para a Clicksign reenviar esse e-mail. O cliente é achado pelo e-mail do signatário (o e-mail do responsável no cadastro ou o de um responsável na Equipe do cliente).',
          'Respostas fixas (antes da IA): gravação no **sábado** = "é possível, com valor adicional, a combinar com a equipe e conforme a disponibilidade" e passa para a equipe; **análise semanal** = "não faz parte dos planos" (sem oferecer orçamento); no **V1**, pergunta sobre roteiro ou direção = "na gravação você tem auxílio, direcionamento, direção criativa e comandos de apoio do videomaker; o conteúdo dos vídeos é alinhado com você".',
          'As respostas do menu e da IA vêm da **Base de respostas** (Ajustes). Com a IA ligada, a mensagem livre do cliente confirmado é respondida pela IA usando só a base, as regras do plano dele e as exceções da ficha, em até 3 frases. Cancelamento, negociação, valores e reclamação séria vão sempre para a equipe. Com a IA desligada, o robô mostra o menu.',
          'Visitante que manda uma pergunta livre (preço, serviço, nicho, "como funciona"): o robô explica o que o Studio faz (tema **O que o Studio faz (visitante)** da base, sem preço), pede nome, empresa, cidade e @ do Instagram e cria o alerta **lead** para a equipe chamar. Nunca fala de clientes.',
          'Cliente: aviso de login estranho no Instagram gera alerta URGENTE na hora (também no recesso). Pedido para trocar o dia de vencimento: o robô diz que os dias são 10 ou 20 e passa para a equipe. Dúvida de gravação (vídeo tremido, luz, áudio, lente, câmera): responde com a dica da base e só depois oferece a equipe.',
          'No recesso, o robô avisa que a equipe não atende nesse período, mas que ele continua ali pra dúvidas; quando passa para a equipe ou anota um orçamento, diz o dia em que a equipe volta.',
          'Áudio, figurinha ou mensagem que o bot não abre (localização, contato): o robô responde 1 linha ("não consigo abrir áudio por aqui 🫂 pode escrever sua dúvida?") e abre um alerta para a equipe ver no Atendimento (no máximo 1 a cada 30 min por conversa). Foto, vídeo e documento de cliente verificado continuam como envio de material.',
          'Uma resposta por pergunta: o que o robô tem a dizer numa mensagem sai junto, numa mensagem só. O aviso de recesso ou de fora do horário vai no máximo 1 vez a cada 24 h por conversa, junto da resposta.',
          'Cumprimento, agradecimento ou "ok" ("boa tarde", "tudo bem?", "obrigada"): 1 linha curta, sem o menu. O menu só aparece na primeira mensagem do dia (quando ela é um cumprimento) ou quando o cliente pede ("menu", "ajuda", "opções").',
          'Pergunta sobre o status de um post ("foi postado?", "já saiu?", "quando sai o reels?"): o robô não afirma nada. Diz que não consegue ver o status por aqui, anota para a equipe confirmar e cria a pendência **Dúvida de conteúdo** no Início.',
          'Pix e boleto (Financeiro, Pix copia e cola e o botão "Pix e boleto"): 2 mensagens. A 1ª só com o código Pix, para tocar e copiar. A 2ª com o valor, a linha digitável, o link da fatura e "se já pagou, me manda o comprovante".',
          'Fora do horário (e no recesso), o robô avisa uma vez quando o atendimento volta. Se o cliente escrever **URGENTE**, vira alerta para a equipe (notificação no celular e WhatsApp de alerta).',
          'Todo número confirmado pelo WhatsApp entra como **Equipe**. Só o **Responsável** vê o financeiro (boletos, pix, nota). Para os outros, o robô diz que esse assunto é só com o responsável.',
          I('Para promover um número a Responsável: Clientes › abra o cliente › **Editar cadastro** › em **Números de WhatsApp**, troque o **Perfil** para **Responsável**. Salva na hora ("Perfil atualizado.").'),
          {t: 'Para promover um número a Responsável, peça ao Isaque (é feito no cadastro do cliente).', p: 'ju'},
          'Quando alguém pede para falar com a equipe, o robô avisa o cliente (fora do horário, seg. a sex. das 9h às 18h, diz quando vão responder), a conversa vira **Aguardando humano** e a equipe recebe o alerta. Se ninguém da equipe responder em 24 h, o robô volta a atender na próxima mensagem do cliente.']},
        {t: 'Sugerir resposta (grupos dos clientes)', passos: [
          'Toque em **Sugerir resposta** no topo do Atendimento (ou dentro da conversa, ou na ficha do cliente, que já vêm com o cliente escolhido).',
          'Escolha o **Cliente**, cole em **Pergunta do cliente** o que ele perguntou no grupo e toque em **Sugerir**.',
          'Com a IA ligada, aparece a **Sugestão da IA**, feita com a base de respostas, o plano e as exceções desse cliente. Com a IA desligada, aparece a **Resposta padrão** mais parecida da base.',
          'Toque em **Copiar** e cole no grupo. Nada é enviado sozinho.',
          'Se aparecer "Assunto para a equipe tratar" (cancelamento, negociação, valor ou reclamação), não responda só com o texto: fale com o Isaque.']},
        {t: 'Material que o cliente manda (Drive)', passos: [
          'Foto, vídeo ou documento que um número **Verificado** manda ao suporte vai sozinho para a pasta do Drive do cliente, em **Stories › AAAA-MM-DD**, com o nome AAAA-MM-DD_HHMM_cliente_n. Vai mesmo com a conversa assumida (aí o robô não responde).',
          'O robô agradece e pergunta só o que faltar dos 4 dados: onde foi, o que foi feito, quem é o arquiteto (e o @) e se pode marcar. As respostas vão para o **CONTEXTO.txt** da pasta do dia.',
          'Na conversa aparece um **Aviso automático** (ex.: "Smart Touch enviou 3 vídeos — já no Drive") com o link **abrir a pasta no Drive**.',
          'Número não verificado: nada é salvo; o robô pede para tocar em **Já sou cliente** e mandar o CPF ou CNPJ.',
          'Cliente sem pasta cadastrada: o material fica na fila e chega o alerta "Cadastre a pasta do Drive de …". Quando a pasta é cadastrada, sobe na hora. Se o Drive falhar, a rotina diária tenta de novo (até 3 vezes) e avisa a equipe se não conseguir.']},
        {t: 'Alertas', passos: [
          'Pedidos de atendimento humano, números novos, números bloqueados e etapas importantes da cobrança geram alertas.',
          'Os alertas vão por WhatsApp para os números cadastrados em Ajustes ("Números que recebem alertas"), aparecem na linha do tempo da ficha do cliente e viram notificação no celular de quem ativou (veja App no celular).',
          'Responder pelo app WhatsApp Business do celular também pausa o robô nessa conversa.']}
      ],
      dicas: ['O número ao lado de **Atendimento** no menu é o total de mensagens não lidas.',
        'Sem internet, a mensagem fica como "Na fila" e vai sozinha quando a conexão voltar.',
        'Com o WhatsApp em modo simulação, nada sai para o cliente: aparece "Registrado (modo simulação)".'],
      cuidado: ['Comentário interno é só para a equipe; mensagem com **Mensagem** selecionado vai para o cliente. Confira qual está marcado antes de enviar.',
        'Nunca mande senha, dados de cartão ou dados bancários pelo chat.']},

    {id: 'app', titulo: 'App no celular', href: '/atendimento.html', ir: 'Abrir o app de atendimento',
      resumo: 'Instalar o app de atendimento, ativar notificações e o login da Ju.',
      serve: 'O app "Atendimento" é a tela de conversas do WhatsApp num ícone do celular, com aviso quando chega mensagem para a equipe.',
      blocos: [
        {t: 'Instalar no Android (Chrome)', passos: [
          'Abra proposta.studiopulga.com.br/atendimento.html no Chrome.',
          'Digite a senha, deixe marcado **Manter conectado neste celular (30 dias)** e toque em **Entrar**.',
          'No menu ⋮ do Chrome, toque em **Instalar app** (ou **Adicionar à tela inicial**).']},
        {t: 'Instalar no iPhone (Safari)', passos: [
          'Abra o mesmo endereço no Safari e entre com a senha.',
          'Toque em Compartilhar › **Adicionar à Tela de Início**.',
          'Abra sempre pelo ícone "Atendimento". No iPhone, as notificações só funcionam com o app instalado assim.']},
        {t: 'Ativar as notificações', passos: [
          'Dentro do app, toque em **Ativar notificações neste celular** (no aviso do topo ou no menu **⋯**) e permita.',
          'Confira no menu **⋯** › **Testar notificação**.',
          'Faça isso em cada celular, com a senha de cada pessoa.',
          'Chega aviso quando: entra mensagem em conversa com a equipe, alguém pede atendimento humano, um visitante novo escreve e, para o Isaque, alertas importantes de cobrança. Conversa que o robô está resolvendo não avisa, a menos que **Notificar todas as mensagens** esteja ligado em Ajustes.']},
        {t: 'Login da Ju', passos: [
          I('Crie a variável ATENDIMENTO_SENHA_JU no Vercel (senha diferente da sua) e faça o redeploy.'),
          'A Ju abre o endereço do app no celular dela, entra com a senha dela, instala e ativa as notificações.',
          'O app mostra "Conectado como" no menu **⋯**.']}
      ],
      dicas: ['O menu **⋯** do app também tem **Atualizar agora**, **Editar respostas rápidas**, **Abrir o Studio OS** e **Sair deste aparelho**.',
        'A prévia da notificação nunca mostra valores, números longos ou links.'],
      cuidado: ['Se o celular for trocado ou perdido, entre no app em outro aparelho e mude a senha no Vercel (peça ajuda ao Claude).']},

    {id: 'propostas', titulo: 'Propostas (Comercial)', tela: 'propostas',
      resumo: 'Funil, situação de cada proposta, link, validade, envio e Lixeira.',
      serve: 'O Comercial mostra todas as propostas em funil, tabela ou histórico, e o detalhe de cada uma: quem abriu, o que escolheu, o link e os envios.',
      blocos: [
        {t: 'Ver o funil', passos: [
          'Abra **Comercial**. Escolha a visão: **Funil**, **Tabela** ou **Histórico** (a lista completa com busca e filtros de antes).',
          'As colunas do funil são **Enviada**, **Abriu**, **Em conversa**, **Fechou** e **Perdida/Expirada**.',
          'Cada cartão mostra nicho, valor, dias na etapa (amarelo acima de 7, vermelho acima de 14), aberturas e última atividade. "Quente" = abriu 2 vezes ou mais nos últimos 14 dias.',
          'Filtros: nicho, **Todo o período**/**30 dias**/**90 dias**, **Só quentes** e **Antigas (+30 dias)**.',
          'No topo: conversão de cada etapa e **Tempo médio até fechar**.']},
        {t: 'Abrir uma proposta', passos: [
          'Toque no cartão (ou na linha). No computador o detalhe abre ao lado; feche com **Fechar** ou Esc.',
          'Veja a validade ("Vence …"), a **Atividade do cliente** (abriu, viu aba, viu plano, escolheu, clicou no WhatsApp) e os e-mails. A atividade mostra os 5 eventos mais recentes; repetições do mesmo aparelho no mesmo minuto viram uma linha só (ex.: "Abriu a proposta (3x)"). **Ver tudo** mostra o resto.',
          '**Copiar link** copia o link exclusivo do cliente.',
          '**WhatsApp** abre um texto pronto (**Envio do link**, **Lembrete** ou **Vence amanhã**). Revise e toque em **Abrir WhatsApp**. Sem número cadastrado, ele pede o número antes (**Trocar número** muda depois).',
          '**E-mail** envia (ou reenvia) a proposta por e-mail. Só funciona com e-mail cadastrado e proposta ativa.']},
        {t: 'Mudar a situação', passos: [
          'Em **Situação**, escolha **Aguardando**, **Ainda não decidiu**, **Escolheu**, **Fechou** ou **Perdido**. Embaixo aparece o que isso faz com os lembretes por e-mail.',
          I('Ao marcar **Fechou** (aqui ou no Follow-up), abre o painel **Novo cliente** já preenchido com a proposta. Veja "Cliente novo (proposta fechada)" em Clientes.'),
          '**Marcar "Em conversa"** coloca a proposta na coluna Em conversa do funil (**Tirar de "Em conversa"** desfaz).',
          'Em **Gerenciar**: **Renovar validade** (ou **Reativar validade**/**Reativar proposta**) pede quantos dias; **Duplicar** cria uma nova a partir desta; **Pausar e-mails desta proposta**/**Retomar e-mails desta proposta**; **Nicho e cliente mulher** (ou **Confirmar nicho**) decide os e-mails de datas especiais.']},
        {t: 'Lixeira: ver e restaurar', passos: [
          'No Comercial, toque em **Lixeira** (no topo, ao lado de **Nova proposta**).',
          'A lista mostra cada proposta excluída, a data em que foi excluída e quantos dias faltam para ser apagada de vez.',
          'Toque em **Restaurar** para a proposta voltar para o Comercial. O link só volta a abrir se ainda estiver dentro da validade e não estiver cancelada; se precisar, use **Renovar validade** no detalhe.',
          I('**Apagar de vez** remove a proposta, o link e os acessos dela. Não dá para desfazer.'),
          'Toque em **Fechar** para sair da Lixeira.']}
      ],
      dicas: ['O status da proposta: **Ativa** (link abre), **Expirada** (passou da validade, link bloqueado) e **Cancelada**. Uma proposta expirada pode ser reativada.',
        '"Aberta em mais de 3 aparelhos" avisa que o link pode ter sido repassado.',
        'Propostas com nome começando com "Teste" contam como teste.'],
      cuidado: ['**Cancelar proposta** e **Mover para a lixeira** bloqueiam o link na hora. A Lixeira guarda por 30 dias (dá para restaurar) e depois apaga de vez, sozinha.']},

    {id: 'nova', titulo: 'Nova proposta', tela: 'nova',
      resumo: 'Criar o link exclusivo, escolher modelo, validade e valores.',
      serve: 'Gera o link exclusivo que o cliente abre para ver a proposta.',
      blocos: [
        {t: 'Criar', passos: [
          'Toque em **Nova proposta** (no Comercial, no Início ou em **Mais**).',
          '**1 · Cliente**: preencha **Nome do cliente**. **E-mail do cliente (opcional)** liga os lembretes por e-mail. **WhatsApp do cliente (opcional)** guarda o número para o botão WhatsApp. Marque **Cliente mulher** se for o caso (campanha do Dia da Mulher).',
          '**2 · Modelo**: **Arquiteto**, **Loja**, **Cardápio** ou **Especial Milão**. Confira o nicho; para trocar, toque em **Alterar**.',
          '**3 · Validade e valores**: escolha **1 dia**, **2 dias**, **3 dias**, **5 dias**, **7 dias** ou **Outra** (1 a 30).',
          'Para mudar valores ou itens só deste cliente, abra **Ajustar valores e itens deste cliente** e, em cada pacote, toque em **itens** (os Padrões não mudam).',
          'Toque em **Gerar e copiar link** ou, com e-mail preenchido, **Gerar e enviar por e-mail**.']},
        ITENS,
        {t: 'Depois de gerar', passos: [
          'Aparece o link curto. Use **Copiar link**, **Copiar mensagem** ou **Compartilhar** (celular).',
          '**Mostrar link completo** mostra o link longo, se precisar.',
          'A proposta já aparece no Comercial, na coluna **Enviada**.']}
      ],
      dicas: ['No Cardápio dá para escolher as abas que o cliente vê, colocar vídeo de abertura, observação e um valor de plano de entrada só para ele.',
        'Os valores padrão de cada modelo ficam em Ajustes › Padrões.'],
      cuidado: ['A validade conta a partir de agora. Depois que expira, o link não abre até você renovar.']},

    {id: 'clientes', titulo: 'Clientes', tela: 'clientes',
      resumo: 'Cadastro, números do WhatsApp, Asaas, ficha e anotações.',
      serve: 'Lista os clientes com contrato e abre a ficha de cada um: situação financeira, conversas, proposta, onboarding, arquivos e anotações.',
      blocos: [
        {t: 'Ver a lista', passos: [
          'Abra **Clientes**. A tabela mostra **Nome**, **Plano**, **Valor** (só o Isaque vê), **Vencimento**, **Término** e **Status** (com a situação no Asaas embaixo).',
          'Quando faltam 60 dias ou menos para o término, aparece o selo **Vence em X d** (vermelho **Venceu** se já passou).',
          'O selo **Plano a confirmar** aparece quando o plano não está definido; **Rascunho** marca o cliente criado sozinho pelo contrato da Clicksign e ainda não conferido.',
          'Filtros por status: **Todos** (menos os encerrados), **Onboarding**, **Ativos**, **Pausados**, **Rascunho**, **Encerrados** e **Atrasados**. Em **Ordenar**, escolha **Término (mais próximo)** para ver primeiro quem vence antes. Ou busque pelo nome.',
          'Toque na linha para abrir a ficha.']},
        {t: 'Usar a ficha', passos: [
          'Ações rápidas: **WhatsApp** (abre a conversa ou o WhatsApp do responsável), **E-mail**, **Copiar senha do onboarding** (copia o link do formulário e a senha), **Drive** e **Manual**.',
          'No topo da **Visão geral** fica o cartão do cliente: plano, valor (só o Isaque vê), dia de vencimento, início, término (com o aviso "Vence em X dias"), status, nicho e situação no Asaas; embaixo, os **Dados cadastrais** (razão social, nome fantasia, CPF ou CNPJ, endereço, Instagram, responsável, e-mail financeiro) e o botão **Contrato na Clicksign**.',
          I('Para preencher esses dados: **Editar cadastro** › **Nicho**, **Valor mensal (R$)**, **Início do contrato**, **Término do contrato**, **Razão social**, **Nome fantasia**, **Endereço**, **Instagram**, **Nome do responsável**, **WhatsApp do responsável**, **E-mail financeiro** e **Link do contrato (Clicksign)**. Em **Situação** há também **onboarding** e **rascunho**.'),
          'Aba **Equipe do cliente**: mostra os **Responsável(is)** e a **Equipe do cliente** (nome, cargo, WhatsApp). Para cadastrar, preencha **Nome**, **Cargo** e **WhatsApp** e toque em **Adicionar à equipe**: a pessoa já entra verificada como equipe. Em cada pessoa: **Desativar**/**Reativar** (para de falar com o suporte) e **Editar e-mail** (digite e toque em **Salvar e-mail**; deixe vazio para apagar). Esse e-mail é só para avisos: o e-mail dos códigos de verificação continua sendo o do cadastro do cliente. O bot pede o e-mail no máximo 1 vez, num momento neutro (nunca junto de Pix/boleto, do financeiro, de um "obrigada" ou do menu) e nunca se o cadastro já tiver e-mail. Se a pessoa ignorar, não pergunta de novo. E-mail de responsável só o Isaque altera.',
          'Nos **Responsável(is)**, a etiqueta **Recebe a cobrança** mostra quem recebe a régua de cobrança pelo WhatsApp (só 1 por cliente). Sem ninguém marcado, vale o 1º responsável cadastrado: aparece **Recebe a cobrança (padrão)**. Para trocar, toque em **Receber cobrança** no responsável certo (só o Isaque). Os outros responsáveis continuam podendo pedir 2ª via e Pix quando quiserem.',
          I('Só o Isaque vê **Tornar responsável** (promove alguém da equipe) e pode desativar um responsável.'),
          'Abas: **Visão geral** (dados, plano e contrato, números e linha do tempo), **Equipe do cliente**, **Conversas**, **Financeiro**, **Proposta/Contrato**, **Onboarding**, **Arquivos** e **Anotações**.',
          'Em **Anotações**, escreva e toque em **Salvar anotação**. Fica com o seu nome e a data. Só a equipe vê.']},
        {t: 'Plano e contrato (Clicksign)', passos: [
          'Na **Visão geral**, o bloco **Plano e contrato** mostra o plano, a situação (**Confirmado** ou **A confirmar**), quem alterou e quando, a data de assinatura e a vigência.',
          'É esse plano que o bot do WhatsApp usa para responder o que o cliente tem direito. Com o plano **A confirmar**, o bot só responde as regras comuns (horário, recesso, prazos e aprovação) e avisa que vai confirmar com a equipe.',
          'Quando um contrato é assinado na Clicksign, o sistema lê o PDF e preenche sozinho: casa pelo CNPJ do contratante (contrato de pessoa física, com CPF, não é lido: cadastre à mão) e grava plano, valor mensal, data de assinatura e vigência. Se não tiver certeza do plano, deixa **A confirmar** e cria o aviso "Confirme o plano de …" no Início.',
          I('Para trocar o plano à mão: escolha em **Plano (escolha manual)** e toque em **Salvar plano**. Fica registrado quem alterou e uma anotação na ficha. Escolher **A confirmar** tira o plano do bot.'),
          I('**Buscar contrato na Clicksign**: procura nos contratos já assinados (pelo nome e pelo e-mail do responsável), lê o PDF e importa se o CNPJ bater. Pode levar até 1 minuto. O cliente precisa ter CNPJ cadastrado.'),
          I('O **Valor mensal (contrato)** e o trecho lido do contrato só aparecem para o Isaque.'),
          {t: 'Só o Isaque altera o plano.', p: 'ju'}]},
        {t: 'Exceções combinadas', passos: [
          'Na **Visão geral**, o bloco **Exceções combinadas** mostra o que foi combinado diferente da regra geral com este cliente. O bot considera isso antes da regra geral.',
          I('Marque **Stories sem aprovação** e/ou **Não marcar @ de arquitetos (só menção oculta)**, escreva outras combinações em **Outras combinações (texto)** e toque em **Salvar exceções**. Fica uma anotação na ficha.'),
          {t: 'Só o Isaque altera as exceções.', p: 'ju'}]},
        {t: 'Material do suporte (Drive)', passos: [
          'Na **Visão geral**, o bloco **Material do suporte (Drive)** mostra se a pasta está cadastrada (com o ID tirado do link), onde o material cai (Stories › AAAA-MM-DD, com CONTEXTO.txt) e quantos arquivos estão esperando.',
          I('Para cadastrar: **Editar cadastro** › **Pasta do Drive (link)** › cole o link da pasta do cliente › **Salvar cliente**. O que estava esperando sobe na hora.'),
          I('A pasta precisa estar compartilhada como **Editor** com a conta de serviço: toque em **Copiar e-mail da conta** e cole no "Compartilhar" do Drive.'),
          {t: 'Para cadastrar a pasta do Drive, peça ao Isaque.', p: 'ju'}]},
        {t: 'Sugerir resposta', passos: [
          'Toque em **Sugerir resposta** no topo da ficha: abre o mesmo painel do Atendimento, já com este cliente (veja o tópico Atendimento).']},
        {t: 'Cliente novo (proposta fechada)', p: 'isaque', passos: [
          'Marque **Fechou** na proposta. Abre o painel **Novo cliente** com empresa, nicho, plano, valor, e-mail e WhatsApp da proposta.',
          'Confira **Plano** (V1, 01, 02, 03 ou Outro), **Valor mensal (R$)**, **Vencimento** (dia 10 ou 20), **Início** e **Duração (meses)** (o término é calculado).',
          'Digite o **CPF ou CNPJ** (a máscara se ajusta sozinha). Com CNPJ, toque em **Buscar CNPJ**: preenche **Razão social**, **Nome fantasia** e **Endereço** com os dados da Receita. Com CPF, o botão fica desligado: preencha à mão.',
          'Complete **Nome do responsável**, **E-mail do responsável**, **WhatsApp do responsável**, **E-mail financeiro** e **Instagram**.',
          '**Salvar depois** guarda como rascunho (na ficha aparece **Continuar cadastro**). **Criar cliente** cria com situação **Onboarding**, liga à proposta, cadastra o responsável no WhatsApp e abre a ficha.']},
        {t: 'Checklist do cliente novo', passos: [
          'Na ficha, em **Pendências de cadastro**: Cadastrar cliente e assinatura no Asaas; Cadastrar contrato no Conta Azul; Enviar contrato na Clicksign; Enviar onboarding; Criar grupo/Trello.',
          'Toque em **Feito** quando terminar (fica registrado quem e quando). **Desfazer** reabre.',
          I('**Criar no Asaas** mostra uma tela de confirmação (cliente, CPF/CNPJ, valor, vencimento, início e 1º vencimento). Só cria o cliente e a assinatura mensal depois de **Confirmar e criar no Asaas**. Se o CNPJ já existir no Asaas, usa o mesmo cliente.'),
          I('O Conta Azul continua manual: cadastre lá e toque em **Feito**.'),
          {t: 'Os itens do Asaas e do Conta Azul são marcados pelo Isaque.', p: 'ju'},
          'Quando o contrato assinado chega da Clicksign, o item **Enviar contrato na Clicksign** é marcado sozinho e o início/término são preenchidos se estiverem vazios.',
          '**Copiar mensagem para o cliente** (no item Enviar onboarding) gera uma senha temporária de 6 caracteres, válida por 7 dias e 1 uso, e copia a mensagem com link + senha + validade. Gerar de novo desativa a anterior não usada. As senhas fixas por nicho continuam valendo.']},
        {t: 'Cliente criado pelo contrato (rascunho)', p: 'isaque', passos: [
          'Contrato assinado com um CNPJ que não está cadastrado cria o cliente como **Rascunho**, com um alerta no Início.',
          'Abra a ficha, toque em **Editar cadastro** e confira **E-mail do responsável**, Asaas e números.',
          'Toque em **Confirmar cadastro** (no aviso amarelo da ficha). Enquanto for rascunho, o bot não atende esse CPF/CNPJ.']},
        {t: 'Cadastrar cliente', p: 'isaque', passos: [
          'Toque em **Novo cliente**.',
          'Preencha **Empresa**, **Contato principal**, **CPF ou CNPJ** (pessoa física ou empresa; a máscara se ajusta sozinha) e **E-mail do responsável**. Os três (empresa, CPF/CNPJ e e-mail) são obrigatórios: é para esse e-mail que vai o código do WhatsApp.',
          'Toque em **Buscar no Asaas pelo CPF/CNPJ**: o campo **Cliente no Asaas** (cus_…) é preenchido sozinho. Se houver mais de um cliente com o mesmo CPF/CNPJ no Asaas, ele mostra os IDs para você colar o certo.',
          'Escolha **Vencimento** (dia 10 ou dia 20) e a **Cláusula de atraso no contrato** (ex.: 5.4; aparece no aviso de pausa).',
          '**Pausa automática no 6º dia**: "sim (padrão do contrato)" pausa os serviços sozinho no 6º dia de atraso; "não pausar automaticamente" só avisa a equipe.',
          'Preencha os links: **Manual de gravação (link)**, **Pasta do Drive (link)** (o link da pasta do cliente no Drive; é para lá que vai o material enviado ao suporte), **Formulário de onboarding (link)** e escolha a **Senha do onboarding**.',
          'Toque em **Salvar cliente**.']},
        {t: 'Adicionar números de WhatsApp', p: 'isaque', passos: [
          'Depois de salvar, aparece **Números de WhatsApp** (para cliente que já existe: ficha › **Editar cadastro**).',
          'Preencha **Telefone**, **Nome** e **Perfil** (**Responsável** ou **Equipe**) e toque em **Adicionar número**.',
          'O número só fica confirmado depois que a pessoa manda o CPF ou CNPJ e o código no WhatsApp. Até lá aparece "aguardando confirmação".',
          'Para trocar o perfil depois, mude o **Perfil** na linha do número. Número bloqueado tem o botão **desbloquear**; **remover** tira o número do cliente.']}
      ],
      dicas: ['Cliente **Encerrado** não recebe o código do WhatsApp nem a cobrança automática.',
        {t: 'Cadastrar e editar clientes é com o Isaque.', p: 'ju'}],
      cuidado: [I('O e-mail do responsável é quem libera o financeiro no WhatsApp. Confira com o cliente antes de salvar.'), I('Confira o plano lido do contrato: é o que o bot vai dizer ao cliente.')]},

    {id: 'fin', titulo: 'Financeiro', tela: 'fin', p: 'isaque',
      resumo: 'Cobranças do Asaas, régua do WhatsApp e cobranças sem vínculo.',
      serve: 'Mostra o que entrou, o que está para receber e o que está atrasado (dados lidos do Asaas, nada é alterado lá) e em que ponto da régua de cobrança está cada cliente.',
      blocos: [
        {t: 'Ler a tela', passos: [
          'No topo: **Recebido no mês**, **A receber**, **Atrasado** e **Clientes pausados**.',
          'Filtros: **Todas**, **Atrasadas**, **Vencem em 7 dias** e **Clientes pausados**.',
          'Na tabela, a coluna **Régua** mostra os avisos já feitos e **Próxima ação** o próximo. Etapas: D-3 (lembrete), D0 (vence hoje), D+2 (pagamento não identificado), D+5 (aviso de pausa), D+6 (pausa), D+10 (a régua para e a equipe decide). Um * indica simulação.',
          'Toque na linha para abrir a ficha do cliente; **Asaas** abre a cobrança.',
          'Coluna **Tipo**: **Automático** (pela descrição do Asaas: "site", "entrada" ou "aditivo" vira projeto), **Mensalidade** ou **Projeto (site)**. Cobrança de projeto só tem D+2, D+5 ("o DESENVOLVIMENTO DO SITE fica pausado; a gestão das redes sociais continua normalmente") e D+10, com textos próprios. Ela nunca fala em pausa dos serviços de marketing e nunca pausa o cliente.']},
        {t: 'Ações', passos: [
          '**Pular régua**: para os avisos automáticos daquela cobrança (pede confirmação; o Asaas continua igual).',
          '**Reativar cliente**: tira o cliente da pausa.',
          '**Simular a régua de hoje**: mostra o que sairia hoje, sem enviar nada.',
          'Na ficha do cliente, aba **Financeiro**: o **Tipo** de cada cobrança em aberto e **Simular régua deste cliente** (quem recebe, o texto atual de cada etapa e o **Texto novo** da versão _v2 com as mensagens de pagamento, sem enviar nada).',
          'Quando o pagamento cai no Asaas, o cliente pausado pela régua volta sozinho para ativo (se não tiver outra cobrança atrasada).']},
        {t: 'Modelos novos e aviso do site', passos: [
          '**Modelos novos na Meta** mostra o status de aprovação de **aviso_atraso_pausa_v3** (novo aviso de pausa da mensalidade, D+5) e **site_pausado_dias** (aviso do site pausado). **Enviar para aprovação na Meta** manda só esses 2, sem enviar nada a clientes. Enquanto o _v3 não for aprovado, a régua usa o modelo de hoje.',
          '**Agendar aviso do site** aparece em cobrança de projeto em atraso. Escolha a data e a hora, toque em **Ver resumo** (cliente, valor, dias de pausa, quem recebe, quando sai) e depois em **Confirmar agendamento**. O aviso sai na primeira rodada automática depois da hora escolhida (9h ou 18h). Para não chegar junto com o aviso de pausa da mensalidade, prefira 18h ou outro dia.',
          'Só agenda com o modelo **Aprovado** na Meta e com um responsável verificado. Com WHATSAPP_ATIVO desligado, sai só em simulação. Esse aviso não entra na régua automática.',
          '**Avisos do site agendados** lista os avisos com o status de cada um. Os agendados têm o botão **Cancelar**.']},
        {t: 'Cobrança "(sem vínculo)"', passos: [
          'Significa que a cobrança existe no Asaas, mas o cliente dela não está ligado a nenhum cadastro em Clientes. Sem vínculo, a régua do WhatsApp não manda nada para ele e a linha não abre ficha.',
          'Para resolver: vá em **Clientes**, abra o cliente (ou **Novo cliente**), toque em **Editar cadastro** › **Buscar no Asaas pelo CPF/CNPJ** (ou cole o ID cus_… em **Cliente no Asaas**) e **Salvar cliente**.',
          'Volte ao Financeiro: a linha passa a mostrar o nome do cliente.']}
      ],
      dicas: ['Os avisos de cobrança vão só para números **Responsável** já confirmados. Sem responsável confirmado, só o e-mail do Asaas vai, e a equipe é avisada nas etapas D+5 e D+6.'],
      cuidado: ['Com o WhatsApp em simulação, nada sai para o cliente: a régua só registra.']},

    {id: 'conteudo', titulo: 'Conteúdo e Cardápio', tela: 'conteudo', p: 'isaque',
      resumo: 'Textos da página, e-mails, WhatsApp e valores do Cardápio. Rascunho e publicar.',
      serve: 'Edita os textos que o cliente vê (página da proposta de cada modelo, inclusive Cardápio e Especial Milão), os e-mails automáticos, as datas especiais, as mensagens de WhatsApp e os dados de contato, sem precisar de programador.',
      blocos: [
        {t: 'Editar e publicar', passos: [
          'Abra **Conteúdo** e escolha a seção: **Página** (Arquiteto, Loja, Cardápio, Especial Milão), **E-mails** (inclusive **Datas especiais**), **WhatsApp** › **Mensagens**, **Dados gerais** › **Contato e assinatura** ou **Histórico** › **Versões publicadas**.',
          'Edite os campos. Use **Negrito** para destacar e as variáveis [Nome], [data], [link], [item], [valor] onde for permitido. **Ver prévia** mostra como fica.',
          '**Salvar rascunho** guarda sem mudar nada para os clientes ("Rascunho salvo. Nada mudou para os clientes ainda.").',
          '**Publicar** mostra o que muda e coloca no ar na hora, sem deploy. Vale para as propostas novas; marque **Aplicar também às propostas ativas** se quiser que quem já tem o link veja o texto novo.']},
        {t: 'Voltar atrás', passos: [
          'Em **Histórico** › **Versões publicadas**, escolha a versão e toque em **Voltar para esta versão** (vai para o rascunho). Depois toque em **Publicar**.',
          '**Restaurar original** volta um campo para o texto de fábrica.']},
        {t: 'Valores do Cardápio e dos planos', passos: [
          'Os valores e itens ficam em **Ajustes** › Padrões: escolha **Planos de gestão** ou **Cardápio**.',
          'Os itens de cada plano usam o mesmo editor da Nova proposta: arraste pela alça **⋮⋮** para reordenar ou soltar na outra coluna, lápis para editar, toque no texto para ocultar.',
          'Altere e toque em **Salvar como novo padrão**. Vale para as próximas propostas; as já enviadas não mudam.',
          '**Restaurar padrão de fábrica** volta aos valores originais (só vale depois de salvar).']}
      ],
      dicas: ['O topo mostra a versão publicada e se há alterações ainda não publicadas.', 'Datas especiais podem ser "Data única" ou "Todo ano".'],
      cuidado: ['Publicar é na hora: confira a prévia antes. E-mails automáticos e mensagens de WhatsApp sempre usam a versão publicada mais recente.']},

    {id: 'emails', titulo: 'E-mails', tela: 'emails', p: 'isaque',
      resumo: 'Envios automáticos das propostas: o que saiu, o que vai sair e quem está bloqueado.',
      serve: 'Acompanha os e-mails automáticos das propostas (envio do link, lembrete, último aviso, datas especiais, confirmação do plano e resumo semanal).',
      blocos: [
        {t: 'Ler a tela', passos: [
          'O topo diz se está em **Modo SIMULAÇÃO** (nada vai para os clientes; o sistema só registra como "Simulado") ou **Envios LIGADOS**.',
          '**Próximos envios (7 dias)**: o que está agendado.',
          '**Enviados e registrados (últimos)**: o que saiu, com a situação (Entregue, Rejeitado, Spam…).',
          '**Bloqueados (não recebem mais nada)**: e-mails rejeitados, marcados como spam ou de quem pediu para sair.',
          '**Enviar teste para mim**: manda um exemplo com dados fictícios para o e-mail de teste.']},
        {t: 'Parar ou religar os e-mails de uma proposta', passos: [
          'No detalhe da proposta, toque em **E-mails desta proposta** para ver o histórico dela.',
          'Use **Pausar e-mails desta proposta** / **Retomar e-mails desta proposta**, ou mude a **Situação** (Escolheu e Fechou param os lembretes).']}
      ],
      dicas: ['Os lembretes saem em dia útil, entre 9h e 11h.'],
      cuidado: ['Quem pediu para sair ou marcou como spam não recebe mais nada, e isso não deve ser desfeito.']},

    {id: 'ajustes', titulo: 'Ajustes', tela: 'ajustes', p: 'isaque',
      resumo: 'Padrões, Pixel, metas, regras dos planos, Clicksign, base de respostas e IA, usuários, notificações, WhatsApp, modelos da Meta e senhas.',
      serve: 'Configurações gerais do painel e do atendimento.',
      blocos: [
        {t: 'Metas e notificações', passos: [
          'Em **Metas**, preencha **Recebido no mês (R$)** e **Propostas fechadas no mês** e toque em **Salvar metas**. Aparecem nas barras do Início e do Financeiro.',
          'Em **Notificações no celular**, marque **Notificar todas as mensagens (inclusive as que a IA está respondendo)** se quiser aviso de tudo. Salva na hora.']},
        {t: 'Regras dos planos (o que o bot responde)', passos: [
          'Em **Regras dos planos**, escolha o plano: **V1**, **01**, **02** ou **03**.',
          'Preencha diárias por mês, horas por diária, posts no feed por semana, **Stories** (Não incluso, Repost ou Ilimitados), design, artes temáticas, drone, análise semanal, reunião mensal e revisões por material.',
          'Marque **A confirmar** no que ainda não está certo: o bot não afirma esse item, diz que vai confirmar com a equipe e abre um alerta.',
          'Em **Itens inclusos** e **Não incluso** (um por linha) fica a lista completa. Pedido de algo que não está no plano: o bot explica que é serviço à parte e oferece orçamento (alerta para o Isaque, sem dar preço).',
          'Toque em **Salvar regras do …**. Fica registrado quem alterou.',
          'Em **Regras comuns** (recesso, horário, prazos, aprovação), edite e toque em **Salvar regras comuns**. **Voltar ao padrão** coloca o texto original (depois salve).']},
        {t: 'Base de respostas (o que o bot responde)', passos: [
          'Em **Base de respostas** ficam as respostas oficiais: tema, pergunta de exemplo, resposta, cláusula, planos em que vale e palavras-chave.',
          'Toque numa resposta para editar, ou em **Nova resposta**. Preencha e toque em **Salvar resposta**. **Cancelar** volta para a lista.',
          '**Vale para os planos**: sem nenhum marcado, vale para todos. **Sempre passar para a equipe**: o bot não negocia o assunto (ex.: cancelamento) e abre alerta. **Ativa** desmarcada tira a resposta do bot sem apagar.',
          'As respostas com o selo **Menu** são usadas pelos botões do WhatsApp ("Enviar material", "Recesso e feriados"): dá para editar o texto, mas não excluir. As outras têm **Excluir** (toque de novo em **Confirmar exclusão**).',
          'Use **Buscar tema ou palavra** para achar uma resposta.',
          'As dicas de gravação (dicas_gravacao, camera_iphone, camera_android, limpar_lente, luz_natural, audio_microfone, estabilidade) também aparecem em **Gravação › Dicas** no WhatsApp: editar aqui muda o texto de lá. Exceção: com os prints do iPhone no ar, as legendas do passo a passo vêm do código; o texto camera_iphone só é usado se faltar alguma imagem.']},
        {t: 'Testar o bot', passos: [
          'Em **Testar o bot**, escolha o **Perfil** (Responsável, Equipe do cliente ou Visitante) e o **Plano**. Em **Cliente**, dá para escolher um cliente real: o teste usa o plano, as exceções e os dados da ficha dele, sem enviar nada. Em **Simular data**, escolha dia e hora para testar recesso, feriado ou fora do horário.',
          '**Rodar as 30 perguntas** testa uma bateria pronta; **Perguntar** testa a **Pergunta livre**. É simulação: nada é enviado no WhatsApp e nenhuma conversa é criada.',
          'A bateria termina com 6 casos do **Já paguei** (cobrança paga, não paga, comprovante, número desconhecido, sem cobrança em aberto e falha do Asaas). Esses casos não consultam o Asaas. Com a variável JA_PAGUEI_ATIVO ligada, escrever "já paguei" na **Pergunta livre** com um **Cliente** escolhido consulta a cobrança real no Asaas, só para ler.',
          'A tabela mostra **Pergunta**, **Resposta** e **Origem** (**Base**, **IA** ou **Menu**), com o tema da base usado embaixo da resposta. Com a IA ligada, cada pergunta usa a IA de verdade e conta no limite do mês.',
          '**Exportar** baixa a tabela (CSV, abre no Excel).']},
        {t: 'IA (Claude)', passos: [
          'O bloco **IA (Claude)** mostra se a IA está **Ligada**, o **Gasto no mês** e **Respostas por modelo (mês)** (quantas respostas saíram do Haiku e do Sonnet, chamadas e custo de cada um). Ela só responde com a variável IA_ATIVA=true no Vercel (e a chave ANTHROPIC_API_KEY). Desligada, o bot fica no menu de opções.',
          '**Modelo das perguntas simples**: Claude Haiku 5.5 (padrão, econômico). **Perguntas abertas com o Sonnet** (**Ligado** por padrão): pergunta longa, aberta ou com várias dúvidas vai para o Sonnet 5.5, que responde mais completo (até ~6 frases); se o Haiku não tiver confiança na resposta, o Sonnet responde no lugar. O Sonnet custa cerca de 20 vezes mais.',
          '**Limite total do mês (US$)** (padrão 15) e **Limite do Sonnet no mês (US$, dentro do total)** (padrão 10). Acabou o do Sonnet: tudo volta para o Haiku. Acabou o total: o bot passa a conversa para a equipe e abre um alerta.',
          '**Máx. de tokens por resposta simples** (100 a 1000, padrão 300), **Máx. de tokens por resposta aberta** (200 a 1500, padrão 600) e **Máx. de respostas da IA por conversa por dia** (padrão 20; passando disso, o bot mostra o menu e abre um alerta). Toque em **Salvar IA**.',
          'No **Testar o bot**, a linha embaixo da resposta mostra qual modelo respondeu e por quê.']},
        {t: 'Clicksign (contratos)', passos: [
          'No topo de **Regras dos planos**: **Clicksign (API)** mostra se o token está configurado (variável CLICKSIGN_TOKEN no Vercel).',
          '**Webhook de contrato assinado** fica **Aguardando** até existir a variável CLICKSIGN_WEBHOOK_SECRET no Vercel. **Copiar endereço** copia o endereço para cadastrar na Clicksign.',
          'Com o webhook ativo, todo contrato finalizado na Clicksign atualiza a ficha do cliente sozinho (veja Clientes › Plano e contrato).']},
        {t: 'Atendimento do WhatsApp', passos: [
          'Em **WhatsApp e onboarding**, escolha **Atendimento (IA, modelos, horário)**.',
          '**Variáveis no Vercel** mostra o que está ok ou falta. **Testar envio (texto)** e **Testar envio (modelo)** mandam para o número de teste.',
          'Preencha **WhatsApp comercial (visitante interessado vai para cá)**, **Números que recebem alertas (Isaque e Ju)** e **Quando a equipe responde pelo celular, a IA fica quieta por (horas)**. Cada um tem o seu **salvar**.',
          '**Aviso de feriado/recesso**: datas de início e fim e o texto; o robô usa nas respostas e trata o período como fora do horário. Toque em **salvar aviso**.',
          '**Manual da IA (o jeito de responder)**: edite e toque em **Salvar manual da IA**. **voltar ao texto padrão** recupera o original.']},
        {t: 'Modelos de mensagem da Meta', passos: [
          'Modelos são mensagens pré-aprovadas pela Meta, usadas fora da janela de 24 h (cobrança, "retomar conversa", alerta da equipe).',
          'Em **Modelos de mensagem (Meta)**, cada modelo mostra a situação: **APPROVED** (aprovado, pode usar), **PENDING** (em análise pela Meta, ainda não pode usar: aguarde a aprovação) e **REJECTED** (recusado, com o motivo).',
          'Toque em **Criar modelos que faltam na Meta** para mandar para aprovação os que ainda não existem. Os que já existem aparecem como "já existia" (nenhum modelo já criado é alterado).',
          'Modelos **_v2** (cobrança e assinatura no formato novo, em blocos, com os botões **Ver fatura** e **Pix e boleto**): a régua só passa a usar cada um depois que a Meta mostrar **APPROVED**. Até lá, continua com o modelo atual. Ao tocar em **Pix e boleto**, o cliente recebe o Pix copia e cola e a linha digitável em mensagens separadas (só o código, para copiar).',
          'Modelos de 12/12: **site_pagamento_nao_identificado**, **site_aviso_pausa** e **site_pagamento_confirmado** (cobrança de projeto/site) e **lembrete_assinatura** (contrato ou aditivo esperando assinatura na Clicksign).']},
        {t: 'Senhas do onboarding', passos: [
          'Em **WhatsApp e onboarding**, escolha **Senhas do onboarding**.',
          '**+ Nova senha** cadastra; **mostrar**, **copiar p/ cliente** (copia link + senha) e **editar** em cada linha.',
          'No cadastro do cliente, escolha a senha em **Senha do onboarding** para o botão **Copiar senha do onboarding** funcionar na ficha.',
          'As senhas temporárias (geradas na ficha por **Copiar mensagem para o cliente**) não aparecem nesta lista.']},
        {t: 'Padrões, Pixel e zona de risco', passos: [
          'Padrões: **Planos de gestão** ou **Cardápio** › **Salvar como novo padrão** (veja Conteúdo e Cardápio).',
          '**Meta Pixel**: cole o **ID do Pixel da Meta**, **Salvar** e **Testar**. Roda só na página do cliente.',
          '**Zona de risco**: **Encerrar propostas ativas…** e **Apagar histórico…** agem em lote e sempre pedem confirmação.',
          '**Sair deste aparelho** encerra a sessão.']}
      ],
      cuidado: ['As configurações do WhatsApp e as regras dos planos valem na hora para todas as conversas.', 'Token e segredo da Clicksign ficam só nas variáveis do Vercel: nunca cole em mensagem, anotação ou arquivo.', 'Na Zona de risco, leia a confirmação com calma: as propostas apagadas vão para a lixeira e, depois de 30 dias, são apagadas de vez.']},

    {id: 'seguranca', titulo: 'Segurança', tela: 'ajustes', telaJu: null, sair: true, ir: 'Ir para Ajustes',
      resumo: 'Senhas, bloqueio por tentativas e como sair.',
      serve: 'Cuidados para ninguém de fora acessar o painel e os dados dos clientes.',
      blocos: [
        {t: 'Senha e bloqueio', passos: [
          'Cada pessoa tem a própria senha. Ela é guardada só nas variáveis do Vercel (ADMIN_PASSWORD do Isaque e ATENDIMENTO_SENHA_JU da Ju), nunca no código.',
          'Depois de 5 senhas erradas seguidas, o acesso fica bloqueado por 10 minutos ("Muitas tentativas erradas. Aguarde 10 minutos.").',
          'A sessão dura até 30 dias com "Manter conectado"; sem marcar, acaba ao fechar o navegador.']},
        {t: 'Sair da sessão', passos: [
          I('No computador: **Ajustes** › **Sair deste aparelho**.'),
          {t: 'No computador: botão **Sair** embaixo do menu lateral, ao lado de "Conectado como Ju".', p: 'ju'},
          'No celular: **Mais** › **Sair**.',
          'No app de atendimento: menu **⋯** › **Sair deste aparelho**.',
          'Ou use o botão **Sair deste aparelho** abaixo.']}
      ],
      cuidado: ['Nunca compartilhe a sua senha, nem por WhatsApp ou e-mail. Se desconfiar que alguém viu, troque a variável no Vercel.',
        'Não peça nem mande senha, cartão ou dados bancários de cliente pelo chat do atendimento.']},

    {id: 'faq', titulo: 'Problemas comuns (FAQ)', tela: 'atend', ir: 'Ir para o Atendimento',
      resumo: 'Robô não respondeu, código que não chegou, notificação, cobrança sem vínculo.',
      serve: 'Respostas rápidas para o que mais acontece.',
      blocos: [
        {t: 'O robô não respondeu o cliente', passos: [
          'Veja a etiqueta da conversa. Em **Com a equipe** ou **Aguardando humano**, o robô fica quieto de propósito (alguém assumiu, respondeu ou o cliente pediu uma pessoa). Para ele voltar, toque em **Devolver p/ IA**.',
          'Se a IA estiver desligada, o robô só mostra o menu. Mensagem de áudio: o robô pede para escrever.',
          'Número bloqueado (3 códigos errados) fica 24 h sem atendimento do robô.',
          I('Com o WhatsApp em modo simulação, nada sai de verdade. Em Ajustes › Atendimento, **Variáveis no Vercel** mostra WHATSAPP_ATIVO e IA_ATIVA.')]},
        {t: 'O cliente diz que não recebeu o código', passos: [
          'O código vai para o **E-mail do responsável** do cadastro, não para o WhatsApp. Peça para olhar o spam.',
          I('Confira no cadastro (ficha › aba **Visão geral**) se o CPF/CNPJ e o **E-mail do responsável** estão certos.'),
          {t: 'Peça ao Isaque para conferir o CPF/CNPJ e o e-mail do responsável no cadastro.', p: 'ju'},
          'O robô responde igual mesmo quando o CPF/CNPJ não está cadastrado: a mensagem não quer dizer que o código foi enviado.',
          'O código vale 10 minutos; depois disso, o cliente manda o CPF ou CNPJ de novo. São no máximo 3 códigos por dia.',
          'Cliente com situação **encerrado** não recebe código.',
          'Se não der certo, assuma a conversa e resolva com o cliente.']},
        {t: 'A notificação não chega', passos: [
          'No iPhone, o app precisa estar instalado na Tela de Início e aberto pelo ícone.',
          'Toque em **Ativar notificações neste celular** e permita. Depois teste em **⋯** › **Testar notificação**.',
          'Se aparecer "faltam as chaves VAPID", faltam as variáveis VAPID no Vercel. Se aparecer "bloqueadas neste aparelho", libere as notificações nas configurações do celular.',
          'Lembre: conversa com o robô não avisa, a menos que **Notificar todas as mensagens** esteja ligado em Ajustes.']},
        {t: 'Cobrança aparece como "(sem vínculo)"', passos: [
          'A cobrança está no Asaas mas o cliente não está ligado a um cadastro.',
          I('Clientes › abra ou crie o cliente › **Editar cadastro** › **Buscar no Asaas pelo CPF/CNPJ** › **Salvar cliente**.'),
          {t: 'Avise o Isaque: ele liga o cliente ao Asaas no cadastro.', p: 'ju'}]},
        {t: 'Aparece "Falta rodar o SQL do Studio OS"', passos: [
          'Algumas funções (anotações, comentário interno, Resolver, Em conversa, notificações) precisam do arquivo db/2026-11-26_studio_os.sql rodado no Supabase.',
          I('Rode o arquivo no SQL Editor do Supabase (ou peça ao Claude).')]},
        {t: 'Não consigo enviar mensagem livre', passos: [
          'Passaram 24 h desde a última mensagem do cliente. Use **Enviar "retomar conversa"** e espere ele responder.']}
      ]}
  ];

  // ===================== TELA =====================
  var A = {q: '', aberto: {}};
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var txtDe = function (x) { return typeof x === 'string' ? x : x.t; };
  var vale = function (x) { if (typeof x === 'string') return true; return !x.p || x.p === EU(); };
  function visiveis() { return T.filter(function (t) { return !t.p || t.p === EU(); }); }
  function textoTopico(t) {
    var L = [t.titulo, t.resumo, t.serve];
    (t.blocos || []).forEach(function (b) { if (!vale(b)) return; L.push(b.t); b.passos.filter(vale).forEach(function (p) { L.push(txtDe(p)); }); });
    (t.dicas || []).filter(vale).forEach(function (d) { L.push(txtDe(d)); });
    (t.cuidado || []).filter(vale).forEach(function (d) { L.push(txtDe(d)); });
    return norm(L.join(' ').replace(/\*\*/g, ''));
  }
  // texto com **negrito** → nós de texto e <b> (sem innerHTML)
  function rico(el, s) {
    String(s).split('**').forEach(function (parte, i) { if (!parte) return; el.appendChild(i % 2 ? E('b', null, parte) : document.createTextNode(parte)); });
    return el;
  }
  function telaDe(t) { return EU() === 'ju' && t.telaJu !== undefined ? t.telaJu : t.tela; }
  function topico(t, abrir, pref, noPainel) {
    var d = E('details', 'aj-top'); d.id = (pref || 'aj-') + t.id; if (abrir) d.open = true;
    var s = E('summary', 'aj-sum'); s.appendChild(E('b', null, t.titulo)); s.appendChild(E('span', null, t.resumo)); d.appendChild(s);
    if (!noPainel) d.addEventListener('toggle', function () { if (!norm(A.q).trim()) A.aberto[t.id] = d.open; });   // aberto pela busca não fica lembrado
    var c = E('div', 'aj-c'); d.appendChild(c);
    c.appendChild(E('h3', null, 'Para que serve')); c.appendChild(rico(E('p'), t.serve));
    (t.blocos || []).filter(vale).forEach(function (b) {
      c.appendChild(E('h3', null, 'Passo a passo · ' + b.t));
      var ol = E('ol'); b.passos.filter(vale).forEach(function (p) { ol.appendChild(rico(E('li'), txtDe(p))); }); c.appendChild(ol);
    });
    var di = (t.dicas || []).filter(vale);
    if (di.length) { c.appendChild(E('h3', null, 'Dicas')); var ul = E('ul'); di.forEach(function (x) { ul.appendChild(rico(E('li'), txtDe(x))); }); c.appendChild(ul); }
    var cu = (t.cuidado || []).filter(vale);
    if (cu.length) { var bx = E('div', 'aj-cuid'); bx.setAttribute('role', 'note'); bx.appendChild(E('h3', null, 'Cuidado')); var u2 = E('ul'); cu.forEach(function (x) { u2.appendChild(rico(E('li'), txtDe(x))); }); bx.appendChild(u2); c.appendChild(bx); }
    var pe = E('div', 'aj-pe');
    if (t.sair) pe.appendChild(B('os-btn', 'Sair deste aparelho', function () { if (window.logout) logout(); }));
    if (t.href) { var a = E('a', 'os-btn pri', t.ir || 'Ir para esta tela'); a.href = t.href; pe.appendChild(a); }
    else if (telaDe(t)) pe.appendChild(B('os-btn pri', t.ir || 'Ir para esta tela', function () { if (noPainel) fechaPainel(true); irPara(telaDe(t)); }));
    c.appendChild(pe);
    return d;
  }
  function render(foco) {
    var sc = $('scrAjuda'); if (!sc) return;
    limpa(sc);
    var hd = E('div', 'scr-hd'); var hx = E('div'); hx.appendChild(E('span', 'mk', 'Como usar o Studio OS')); hx.appendChild(E('h1', 'tt', 'Ajuda')); hd.appendChild(hx); sc.appendChild(hd);
    var bu = E('div', 'busca aj-busca'); var lb = E('label', 'sr', 'Buscar na ajuda'); lb.htmlFor = 'ajQ'; bu.appendChild(lb);
    if (window.ICO) { var ic = E('span'); ic.innerHTML = ICO('search', 18); if (ic.firstChild) bu.appendChild(ic.firstChild); }   // ícone fixo do admin (sem dados)
    var inp = E('input', 'inp'); inp.id = 'ajQ'; inp.type = 'search'; inp.placeholder = 'Buscar na ajuda'; inp.autocomplete = 'off'; inp.value = A.q; bu.appendChild(inp); sc.appendChild(bu);
    var st = E('div', 'aj-st'); st.id = 'ajSt'; st.setAttribute('role', 'status'); sc.appendChild(st);
    var idx = E('nav', 'aj-idx'); idx.id = 'ajIdx'; idx.setAttribute('aria-label', 'Tópicos da ajuda'); sc.appendChild(idx);
    var L = E('div', 'aj-lista'); L.id = 'ajLista'; sc.appendChild(L);
    visiveis().forEach(function (t) {
      var c = B('aj-card', null, function () { abreTopico(t.id); }); c.setAttribute('data-aj', t.id);
      c.appendChild(E('b', null, t.titulo)); c.appendChild(E('span', null, t.resumo)); idx.appendChild(c);
      L.appendChild(topico(t, A.aberto[t.id] || t.id === foco));
    });
    inp.addEventListener('input', function () { A.q = inp.value; filtra(); });
    filtra(true);
  }
  function filtra(inicial) {
    var q = norm(A.q).trim(), pal = q ? q.split(/\s+/) : [], n = 0;
    visiveis().forEach(function (t) {
      var ok = !pal.length || (function (tx) { return pal.every(function (p) { return tx.indexOf(p) > -1; }); })(textoTopico(t));
      var d = $('aj-' + t.id), c = document.querySelector('#ajIdx [data-aj="' + t.id + '"]');
      if (d) { d.hidden = !ok; if (ok && pal.length) d.open = true; else if (!pal.length && !inicial) d.open = !!A.aberto[t.id]; }
      if (c) c.hidden = !ok;
      if (ok) n++;
    });
    var st = $('ajSt'); if (!st) return;
    st.textContent = !pal.length ? '' : n ? n + (n === 1 ? ' tópico encontrado' : ' tópicos encontrados') : 'Nada encontrado para "' + A.q + '". Tente outra palavra.';
  }
  function abreTopico(id) {
    var d = $('aj-' + id); if (!d) return;
    if (d.hidden) { A.q = ''; var i = $('ajQ'); if (i) i.value = ''; filtra(); }
    d.open = true; A.aberto[id] = true;
    d.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    var s = d.querySelector('summary'); if (s) s.focus({preventScroll: true});
  }
  // abre a Ajuda (opcional: direto num tópico)
  window.osAjuda = function (topicoId) {
    if (topicoId && !visiveis().some(function (t) { return t.id === topicoId; })) topicoId = null;
    if (!document.getElementById('scrAjuda').classList.contains('on')) { A.foco = topicoId; irPara('ajuda'); return; }
    if (topicoId) { A.q = ''; render(topicoId); setTimeout(function () { abreTopico(topicoId); }, 30); }
  };
  window.osAjudaTela = function () { var f = A.foco; A.foco = null; render(f); if (f) setTimeout(function () { abreTopico(f); }, 30); };

  // ===================== painel lateral contextual (botão "?" e tecla ?) =====================
  // Mostra o tópico da tela atual sem sair dela; tem busca, "Ver todos os tópicos" e fechar (Esc também fecha).
  var PN = {el: null, volta: null, topico: null};
  var TELA_TOPICO = {scrInicio: 'inicio', scrAtend: 'atend', secHist: 'propostas', scrDetalhe: 'propostas', secNova: 'nova', scrClientes: 'clientes',
    scrFicha: 'clientes', scrFin: 'fin', scrConteudo: 'conteudo', scrEmails: 'emails', scrAjustes: 'ajustes'};
  function topicoDaTela() {
    var sc = document.querySelector('#main .scr.on, #main > section.on');
    var id = sc && TELA_TOPICO[sc.id];
    return id && visiveis().some(function (t) { return t.id === id; }) ? id : 'primeiros';
  }
  function abrePainel(topicoId) {
    if (!topicoId || !visiveis().some(function (t) { return t.id === topicoId; })) topicoId = topicoDaTela();
    PN.topico = topicoId;
    if (!PN.el) {
      var f = E('div', 'aj-pn-fundo'); f.id = 'ajPnF'; f.addEventListener('click', function () { fechaPainel(); });
      var el = E('aside', 'aj-pn'); el.id = 'ajPn'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ajPnT');
      var hd = E('div', 'aj-pn-hd'); var tt = E('h2', null, 'Ajuda'); tt.id = 'ajPnT'; hd.appendChild(tt);
      hd.appendChild(B('os-btn sm', '✕ Fechar', function () { fechaPainel(); }, 'Fechar a ajuda')); el.appendChild(hd);
      var bu = E('div', 'busca aj-busca'); var lb = E('label', 'sr', 'Buscar na ajuda'); lb.htmlFor = 'ajPnQ'; bu.appendChild(lb);
      if (window.ICO) { var ic = E('span'); ic.innerHTML = ICO('search', 18); if (ic.firstChild) bu.appendChild(ic.firstChild); }   // ícone fixo do admin (sem dados)
      var q = E('input', 'inp'); q.id = 'ajPnQ'; q.type = 'search'; q.placeholder = 'Buscar em toda a ajuda'; q.autocomplete = 'off'; bu.appendChild(q); el.appendChild(bu);
      var st = E('div', 'aj-st'); st.id = 'ajPnSt'; st.setAttribute('role', 'status'); el.appendChild(st);
      var corpo = E('div', 'aj-pn-c'); corpo.id = 'ajPnC'; el.appendChild(corpo);
      var pe = E('div', 'aj-pn-pe'); pe.appendChild(B('os-btn', 'Ver todos os tópicos', function () { fechaPainel(true); osAjuda(); })); el.appendChild(pe);
      q.addEventListener('input', painelConteudo);
      // Esc fecha o painel de qualquer lugar (e não fecha mais nada que esteja atrás dele)
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && PN.el && PN.el.classList.contains('on')) { e.preventDefault(); e.stopPropagation(); fechaPainel(); }
      }, true);
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab') return;   // o foco fica dentro do painel
        var fo = [].filter.call(el.querySelectorAll('button, a[href], input, summary'), function (x) { return x.offsetParent !== null; });
        if (!fo.length) return;
        if (e.shiftKey && document.activeElement === fo[0]) { e.preventDefault(); fo[fo.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === fo[fo.length - 1]) { e.preventDefault(); fo[0].focus(); }
      });
      document.body.appendChild(f); document.body.appendChild(el); PN.el = el;
    }
    if (!PN.el.classList.contains('on')) PN.volta = document.activeElement;
    $('ajPnQ').value = ''; painelConteudo();
    $('ajPnF').classList.add('on'); PN.el.classList.add('on'); document.body.classList.add('aj-pn-aberto');
    PN.el.scrollTop = 0; $('ajPnC').scrollTop = 0;
    setTimeout(function () { var x = PN.el.querySelector('.aj-pn-c summary'); (x || $('ajPnQ')).focus({preventScroll: true}); }, 30);
  }
  function painelConteudo() {
    var c = limpa($('ajPnC')), q = norm($('ajPnQ').value).trim(), pal = q ? q.split(/\s+/) : [], st = $('ajPnSt');
    if (!pal.length) { st.textContent = ''; var t0 = visiveis().filter(function (t) { return t.id === PN.topico; })[0]; if (t0) c.appendChild(topico(t0, true, 'ajp-', true)); return; }
    var L = visiveis().filter(function (t) { var tx = textoTopico(t); return pal.every(function (p) { return tx.indexOf(p) > -1; }); });
    st.textContent = L.length ? L.length + (L.length === 1 ? ' tópico encontrado' : ' tópicos encontrados') : 'Nada encontrado. Tente outra palavra.';
    L.forEach(function (t) { c.appendChild(topico(t, L.length === 1, 'ajp-', true)); });
  }
  function fechaPainel(semFoco) {
    if (!PN.el || !PN.el.classList.contains('on')) return;
    PN.el.classList.remove('on'); $('ajPnF').classList.remove('on'); document.body.classList.remove('aj-pn-aberto');
    var v = PN.volta; PN.volta = null;
    if (!semFoco && v && document.contains(v) && v.focus) v.focus();
  }
  window.osAjudaPainel = abrePainel;
  window.osAjudaFechar = fechaPainel;

  // ===================== botão "?" no cabeçalho de cada tela =====================
  var CAB = [
    ['#osIni .scr-hd', 'inicio'], ['#scrAtend .ax-hd-ac', 'atend'], ['#osCom .scr-hd', 'propostas'], ['#scrDetalhe .dt-top', 'propostas'],
    ['#secNova .scr-hd', 'nova'], ['#scrClientes .scr-hd', 'clientes'], ['#scrFicha .os-fc-hd', 'clientes'], ['#scrFin .scr-hd', 'fin'],
    ['#scrConteudo .scr-hd', 'conteudo'], ['#scrEmails .scr-hd', 'emails'], ['#scrAjustes .scr-hd', 'ajustes']
  ];
  function poeBotoes() {
    CAB.forEach(function (c) {
      var hd = document.querySelector(c[0]); if (!hd || hd.querySelector('.os-ajuda-b')) return;
      var b = B('os-ajuda-b', '?', function (ev) { ev.stopPropagation(); abrePainel(c[1]); }, 'Ajuda desta tela'); b.title = 'Ajuda desta tela';
      var ac = hd.querySelector('.os-hd-ac');
      if (ac) ac.insertBefore(b, ac.firstChild);
      else if (hd.classList.contains('ax-hd-ac')) hd.insertBefore(b, hd.firstChild);
      else { b.classList.add('so'); hd.appendChild(b); }
    });
  }
  var agend = 0;
  function observa() {
    var m = $('main'); if (!m || !window.MutationObserver) return;
    new MutationObserver(function () { if (agend) return; agend = requestAnimationFrame(function () { agend = 0; poeBotoes(); }); }).observe(m, {childList: true, subtree: true});
    poeBotoes();
  }

  // ===================== atalho "?" e endereço #ajuda =====================
  document.addEventListener('keydown', function (e) {
    if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
    var a = document.activeElement, tg = a && a.tagName;
    if (tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || (a && a.isContentEditable)) return;
    if (!$('adminWrap') || $('adminWrap').style.display !== 'block') return;
    if (document.querySelector('#hModal, .os-k.on, .os-dr.on, .os-sheet.on, .ax-rr, .aj-pn.on')) return;
    e.preventDefault(); abrePainel(topicoDaTela());
  });
  var entrou = window.appEntrou;
  window.appEntrou = function () {
    if (entrou) entrou();
    var m = /^#ajuda(?:=([a-z]+))?$/.exec(location.hash || '');
    if (m) osAjuda(m[1] || null);
  };
  observa();
})();
