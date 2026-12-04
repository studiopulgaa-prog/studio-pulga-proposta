-- Base de respostas do bot + exceções combinadas por cliente (03/12/2026)
-- Rodar DEPOIS de db/2026-12-03_clicksign_planos.sql (as listas abaixo incluem os itens daquele arquivo).
-- Só ADIÇÕES: tabela nova kb_respostas, colunas novas em wa_clientes (exceções), novo tipo de alerta "urgencia",
-- aviso do recesso em wa_config (só se ainda não houver avisos) e as exceções da Smart Touch (se ela já estiver cadastrada).
-- Acesso como o resto do WhatsApp: RLS ligada, nada para anon/authenticated; o servidor lê/grava pelas funções wa_* com EMAIL_SECRET.
-- Reversão: db/2026-12-03_kb_respostas_REVERSAO.sql
begin;

create table if not exists public.kb_respostas (
  id uuid primary key default gen_random_uuid(),
  chave text unique check (chave is null or chave ~ '^[a-z0-9_]{2,40}$'),   -- atalho usado pelo menu (ex.: recesso, enviar_material)
  tema text not null check (char_length(tema) between 2 and 80),
  pergunta_exemplo text check (pergunta_exemplo is null or char_length(pergunta_exemplo) <= 300),
  resposta text not null check (char_length(resposta) between 2 and 2000),
  clausula text check (clausula is null or char_length(clausula) <= 60),
  planos jsonb not null default '[]'::jsonb check (jsonb_typeof(planos) = 'array'),       -- vazio = vale para todos os planos
  palavras jsonb not null default '[]'::jsonb check (jsonb_typeof(palavras) = 'array'),   -- palavras-chave (busca sem IA)
  encaminhar boolean not null default false,   -- assunto que sempre vai para a equipe (o bot não negocia)
  ordem int not null default 100,
  ativo boolean not null default true,
  atualizado_por text check (atualizado_por is null or atualizado_por in ('isaque', 'ju', 'sistema')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.kb_respostas enable row level security;
revoke all on public.kb_respostas from anon, authenticated;

-- conteúdo inicial (passado pelo Isaque em 03/12/2026; números entre parênteses = cláusulas do contrato)
insert into public.kb_respostas (chave, tema, pergunta_exemplo, resposta, clausula, planos, palavras, encaminhar, ordem, atualizado_por) values
('recesso', 'Recesso de fim de ano', 'vocês trabalham no fim de ano?',
 'nosso recesso vai de 21/12/2026 a 03/01/2027 e a gente volta na segunda, 04/01/2027 💫 nesse período não tem captação, atendimento nem stories. os posts de feed já ficam agendados, e o material enviado no recesso é produzido a partir do retorno. o recesso não tem desconto nem reposição.',
 '19.1 a 19.4', '[]', '["recesso","fim de ano","natal","ano novo","ferias","janeiro","dezembro"]', false, 10, 'sistema'),
('feriados', 'Feriados e fins de semana', 'tem atendimento no feriado?',
 'em feriados e fins de semana não tem atendimento. conteúdo para essas datas precisa chegar com 5 dias úteis de antecedência 💌',
 '19.5', '[]', '["feriado","fim de semana","sabado","domingo","emenda"]', false, 20, 'sistema'),
('horario', 'Horário de atendimento', 'qual o horário de vocês?',
 'nosso atendimento é de segunda a sexta, das 9h às 18h. mensagem fora desse horário é respondida no próximo dia útil 🫂',
 '7.7 e 11.4', '[]', '["horario","que horas","atendimento","responde","demora"]', false, 30, 'sistema'),
('diaria', 'Diária de captação', 'como funciona a diária?',
 'a diária tem data fixa no mês: no plano 02 é 1 diária por mês de até 3h, e no plano 03 são 2. tem tolerância de 20 min; depois disso, é cobrado R$ 140 por hora iniciada.',
 '6.1 e 16.2', '[]', '["diaria","captacao","gravacao","gravar","filmagem","hora extra","atraso na gravacao"]', false, 40, 'sistema'),
('remarcar_diaria', 'Remarcar ou cancelar diária', 'consigo remarcar a gravação?',
 'remarcação ou cancelamento com menos de 48h: a diária é perdida. com mais de 48h, depende da agenda e não dá pra garantir no mesmo mês. diária que cai em feriado não é reposta.',
 '6.3 a 6.5', '[]', '["remarcar","cancelar gravacao","adiar","mudar a data","reagendar","desmarcar"]', false, 50, 'sistema'),
('diaria_adicional', 'Diária adicional ou gravação fora da data', 'dá pra gravar em outro dia?',
 'diária adicional ou gravação fora da data combinada é cobrada à parte, precisa ser pedida com 72h de antecedência e depende da agenda 💫',
 '6.6 e 16.3', '[]', '["diaria extra","diaria adicional","outro dia","gravacao extra","mais uma gravacao","fora da data"]', false, 60, 'sistema'),
('raio', 'Raio de cobertura', 'vocês gravam em outra cidade?',
 'praia grande, santos e são vicente não têm custo, com até 2 locais por diária. outras cidades só com acordo de custo. deslocamento entre obras no mesmo dia é com o transporte do cliente.',
 '2.4, 6.7 e 16.5', '[]', '["cidade","raio","deslocamento","longe","guaruja","cubatao","mongagua","sao paulo","obra em","local"]', false, 70, 'sistema'),
('prazos', 'Prazos de entrega', 'quando fica pronto?',
 'vídeo e foto ficam prontos em até 7 dias úteis depois da captação. arte e design, em até 10 dias úteis depois de recebermos todas as informações 💫',
 '9.1', '[]', '["prazo","quando fica pronto","entrega","quanto tempo","demora","pronto"]', false, 80, 'sistema'),
('revisoes', 'Revisões', 'posso pedir ajuste?',
 'cada material tem até 2 revisões, com os ajustes pedidos juntos numa mensagem só. mudança de conceito ou regravação já é um serviço novo.',
 '9.2 e 7.5', '[]', '["revisao","ajuste","alteracao","alterar","mudar o video","refazer","corrigir"]', false, 90, 'sistema'),
('artes', 'Artes e design gráfico', 'vocês fazem convite / arte de vaga?',
 'datas comemorativas, feriados e aniversários são conteúdo temático e já estão inclusos. convite, vaga, placa, folder e impresso são design gráfico: inclusos só no plano 03; nos outros planos, orçamos à parte 💌',
 '25', '[]', '["arte","design","convite","vaga","placa","folder","impresso","flyer","cartao","aniversario","data comemorativa"]', false, 100, 'sistema'),
('stories', 'Stories', 'vocês fazem stories todo dia?',
 'no plano 02 os stories são repost estratégico do que você manda pra gente. stories ilimitados só no plano 03 💫',
 '25', '[]', '["stories","story","storys","repost","postar stories"]', false, 110, 'sistema'),
('drone', 'Drone', 'tem drone?',
 'drone é só no plano 03 ou contratado à parte 💫',
 '25', '[]', '["drone","aereo","imagem aerea","vista de cima"]', false, 120, 'sistema'),
('post_extra', 'Post extra ou fora do calendário', 'dá pra postar mais um?',
 'post extra ou fora do calendário é ampliação de escopo, então orçamos à parte 💌',
 '2.3', '[]', '["post extra","mais um post","fora do calendario","postar hoje","publicacao extra","post a mais"]', false, 130, 'sistema'),
('aprovacao', 'Aprovação', 'como eu aprovo?',
 'o feed é aprovado pelo trello: é só comentar "aprovado" no card, em até 48h. sem resposta, o studio pode não publicar. stories podem ser aprovados aqui no whatsapp 🫂',
 '7.1 a 7.4', '[]', '["aprovar","aprovacao","trello","aprovado","card"]', false, 140, 'sistema'),
('enviar_material', 'Como enviar material', 'como mando as fotos?',
 'manda aqui no suporte, sempre como DOCUMENTO (assim não perde qualidade) 💫

no iphone: toca no + > documento > escolher foto ou vídeo > seleciona > enviar.
no android: toca no clipe 📎 > documento > procurar outros documentos > galeria (ou imagens/vídeos) > seleciona > enviar.

e me conta os 4 dados:
1. onde (obra e cidade)
2. o que foi feito
3. quem (arquiteto e @)
4. se pode marcar',
 null, '[]', '["enviar","mandar","material","foto","video","arquivo","documento","qualidade","comprimiu"]', false, 150, 'sistema'),
('arquivos_brutos', 'Arquivos brutos e encerramento', 'vocês mandam os arquivos brutos?',
 'os arquivos brutos não são entregues. no encerramento, o material editado fica num drive organizado, disponível por 5 dias corridos depois do envio do link.',
 '8', '[]', '["bruto","brutos","arquivo original","raw","drive final","encerramento","fim do contrato"]', false, 160, 'sistema'),
('trafego', 'Tráfego pago e outras redes', 'vocês fazem anúncio?',
 'tráfego pago e outras redes ficam fora do plano e só entram por aditivo. a verba de anúncio é sempre do cliente 💌',
 '12 e 13', '[]', '["trafego","anuncio","impulsionar","ads","tiktok","linkedin","youtube","facebook","verba"]', false, 170, 'sistema'),
('atraso_pagamento', 'Pagamento em atraso', 'paguei atrasado, tem multa?',
 'pagamento em atraso tem multa de 2% e juros de 1% ao mês; depois de 5 dias, os serviços podem ser pausados. cobrança e boleto eu só trato com o responsável do contrato.',
 '5.4', '[]', '["atraso","atrasado","multa","juros","pausado","pausa"]', false, 180, 'sistema'),
('cancelamento', 'Cancelamento', 'quero cancelar',
 'o cancelamento precisa de aviso de 30 dias e tem multa de 30% dos meses restantes (20% na renovação). esse assunto é com a equipe, já avisei por aqui 🫂',
 '10 e 24.4', '[]', '["cancelar","cancelamento","encerrar contrato","rescindir","sair do plano","parar o contrato"]', true, 190, 'sistema'),
('resultados', 'Resultados', 'vou ter quantos seguidores?',
 'a gente cuida da estratégia e do conteúdo com todo o carinho, mas não garante número de seguidores nem vendas 💫',
 '11.1', '[]', '["seguidores","vendas","resultado","garantia","engajamento","alcance","crescer"]', false, 200, 'sistema'),
('login_instagram', 'Login no Instagram', 'chegou um aviso de login no instagram',
 'a equipe sempre avisa antes de entrar na sua conta. se chegou uma notificação de login que você não esperava, me avisa aqui que eu passo pra equipe na hora 🫂',
 null, '[]', '["login","senha do instagram","notificacao","acesso","entraram na conta","codigo do instagram"]', false, 210, 'sistema')
on conflict (chave) do nothing;

-- ===== exceções combinadas por cliente (o bot considera antes da regra geral) =====
alter table public.wa_clientes add column if not exists excecoes text check (excecoes is null or char_length(excecoes) <= 1000);
alter table public.wa_clientes add column if not exists excecoes_marcadores jsonb not null default '[]'::jsonb check (jsonb_typeof(excecoes_marcadores) = 'array');
-- Smart Touch (se já estiver cadastrada): stories sem aprovação + não marcar @ de arquitetos (só menção oculta)
update public.wa_clientes set excecoes_marcadores = '["stories_sem_aprovacao","sem_marcar_arquitetos"]'::jsonb, updated_at = now()
 where nome ilike '%smart%touch%' and excecoes_marcadores = '[]'::jsonb;

-- ===== recesso no aviso do atendimento (só se ainda não houver nenhum aviso salvo) =====
insert into public.wa_config (chave, valor) values
('avisos', '[{"inicio":"2026-12-21","fim":"2027-01-03","texto":"recesso de fim de ano: voltamos na segunda, 04/01/2027","fechado":true}]'::jsonb)
on conflict (chave) do nothing;

-- ===== novo tipo de alerta: urgência fora do horário =====
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia'));

-- ===== acesso pelas funções wa_* =====
create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

create or replace function public.wa_del(p_secret text, p_tabela text, p_filtro jsonb)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if not public._email_ok(p_secret) then raise exception 'nao autorizado'; end if;
  if p_tabela not in ('onboarding_senhas', 'wa_contatos', 'wa_codigos', 'wa_eventos', 'kb_respostas') then raise exception 'tabela'; end if;
  if p_filtro is null or p_filtro = '{}'::jsonb then raise exception 'filtro obrigatorio'; end if;
  execute format('delete from public.%I where %s', p_tabela, public._wa_where(p_filtro));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.wa_del(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.wa_del(text, text, jsonb) to anon;   -- o servidor chama com a anon + EMAIL_SECRET; sem o segredo, recusa

commit;
