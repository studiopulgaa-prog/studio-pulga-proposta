-- Base de respostas: dicas de gravação e assuntos novos (11/12/2026, pacote pré-recesso, parte 5)
-- Rodar DEPOIS de db/2026-12-11_follow_arquivo.sql. Só INSERE chaves novas: se a chave já existir, NÃO mexe
-- (os textos que o Isaque editou, como diaria, artes e stories, ficam como estão).
-- Chaves novas: dicas_gravacao, camera_iphone, camera_android, limpar_lente, luz_natural, audio_microfone,
--   estabilidade, segunda_via, alteracao_video, equipe_cliente, trello.
-- Prazo de edição, remarcar gravação, enviar material e recesso já existem (prazos, remarcar_diaria, enviar_material, recesso).
-- Reversão: db/2026-12-11_kb_dicas_REVERSAO.sql
begin;

insert into public.kb_respostas (chave, tema, pergunta_exemplo, resposta, planos, palavras, encaminhar, ordem, atualizado_por) values
('dicas_gravacao', 'Dicas de gravação', 'como gravar um vídeo bom no celular?', 'dicas rapidinhas pra gravar bem 🎬

• celular na vertical (9:16) e lente limpa
• luz natural de frente ou de lado, nunca atrás
• segura firme com as duas mãos e mexe devagar
• fala pertinho do celular, em lugar sem eco
• takes de 5 a 30 segundos, com 2 segundos parado no começo e no fim

quer o passo a passo da câmera? toca em Dicas de gravação no menu 💫', '[]'::jsonb, '["dica", "dicas", "gravar", "filmar", "como gravar"]'::jsonb, false, 300, 'sistema'),
('camera_iphone', 'Câmera do iPhone', 'como configuro a câmera do iphone?', 'no iphone 📱

1. ajustes > câmera > gravar vídeo > 4K a 30 qps
2. ajustes > câmera > grade: ligada (ajuda a alinhar)
3. em gravar vídeo, desliga o vídeo HDR (as cores ficam mais fiéis nas redes)
4. grava na vertical (9:16), no modo vídeo, com a lente 1x', '[]'::jsonb, '["iphone", "4k", "hdr", "grade", "resolução", "configurar câmera", "qps"]'::jsonb, false, 310, 'sistema'),
('camera_android', 'Câmera do Android', 'como configuro a câmera do android?', 'no android 📱 (os nomes mudam um pouco de marca pra marca)

1. câmera > engrenagem > tamanho do vídeo: 4K (UHD) a 30 fps
2. liga as linhas de grade
3. desliga o vídeo HDR / HDR10+
4. grava na vertical (9:16), no modo vídeo, com a lente 1x', '[]'::jsonb, '["android", "samsung", "motorola", "xiaomi", "4k", "hdr", "grade", "fps"]'::jsonb, false, 320, 'sistema'),
('limpar_lente', 'Limpar a lente', 'a imagem está embaçada', 'antes de gravar, limpa a lente com um paninho macio (de óculos ou camiseta de algodão) 🧽 marca de dedo deixa a imagem embaçada e com brilho estourado. evita papel e álcool.', '[]'::jsonb, '["lente", "embaçad", "embacad", "limpar", "mancha"]'::jsonb, false, 330, 'sistema'),
('luz_natural', 'Luz natural e contraluz', 'qual a melhor luz pra gravar?', 'luz natural é a melhor amiga ☀️ grava de frente pra janela ou com a luz batendo de lado. contraluz (janela ou sol atrás) escurece o assunto e estoura o fundo. no ambiente, acende as luzes e abre as cortinas, e evita o sol forte do meio-dia.', '[]'::jsonb, '["luz", "contraluz", "escuro", "iluminação", "janela", "sol"]'::jsonb, false, 340, 'sistema'),
('audio_microfone', 'Áudio e microfone', 'o som ficou ruim', 'pra áudio limpinho 🎙️ fala perto do celular (de um palmo a um braço), em lugar sem eco e sem barulho (ar-condicionado, obra, rua). microfone de lapela ajuda muito. grava 5 segundos de teste e escuta antes de gravar tudo.', '[]'::jsonb, '["áudio", "audio", "microfone", "lapela", "som", "eco", "barulho"]'::jsonb, false, 350, 'sistema'),
('estabilidade', 'Estabilidade', 'o vídeo ficou tremido', 'pra imagem firme 🤳 segura com as duas mãos, cotovelos colados no corpo, e anda devagar. se tiver, usa tripé ou estabilizador (gimbal). nada de zoom gravando: prefere chegar mais perto.', '[]'::jsonb, '["tremido", "tremendo", "estabilidade", "tripé", "tripe", "gimbal", "estabilizador"]'::jsonb, false, 360, 'sistema'),
('segunda_via', '2ª via e Pix', 'pode me mandar a segunda via?', 'a 2ª via do boleto e o pix eu mando por aqui só para o responsável do contrato 💌 é só tocar em Financeiro no menu.', '[]'::jsonb, '["segunda via", "2a via", "2ª via", "pix", "boleto"]'::jsonb, false, 370, 'sistema'),
('alteracao_video', 'Pedir alteração no vídeo', 'quero mudar uma coisa no vídeo', 'pra pedir alteração, manda tudo numa mensagem só, com o minuto e o que mudar (ex.: "0:12 trocar a música"). cada material tem até 2 revisões; mudança de conceito ou regravação já é um serviço novo 💫', '[]'::jsonb, '["alteração", "alteracao", "alterar", "ajuste", "mudar o vídeo", "trocar"]'::jsonb, false, 380, 'sistema'),
('equipe_cliente', 'O que a equipe do cliente pode pedir', 'sou da equipe, o que posso pedir?', 'quem é da equipe do cliente pode falar comigo sobre gravação, envio de material, aprovação de stories, prazos e dúvidas do plano 💫 financeiro, boleto, contrato e cancelamento são só com o responsável do contrato.', '[]'::jsonb, '["equipe", "colaborador", "funcionário", "funcionario", "assistente", "posso pedir"]'::jsonb, false, 390, 'sistema'),
('trello', 'Trello', 'como funciona o trello?', 'o feed é organizado no trello: cada post tem um card. pra aprovar, comenta "aprovado" no card em até 48h; pra pedir ajuste, comenta no card o que mudar 💌 se não tiver acesso, me avisa que eu peço pra equipe liberar.', '[]'::jsonb, '["trello", "card", "cartão"]'::jsonb, false, 400, 'sistema')
on conflict (chave) do nothing;

commit;
