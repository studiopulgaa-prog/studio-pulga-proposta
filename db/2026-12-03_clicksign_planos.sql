-- Clicksign + regras dos planos (03/12/2026)
-- Só ADIÇÕES: tabela nova planos_regras (matriz dos planos, fonte única), colunas novas em wa_clientes (contrato da Clicksign)
-- e mais tipos de alerta. Nenhum dado existente é alterado.
-- Acesso como o resto do WhatsApp: RLS ligada, nada para anon/authenticated; o servidor lê/grava pelas funções wa_* com EMAIL_SECRET.
-- Reversão: db/2026-12-03_clicksign_planos_REVERSAO.sql
begin;

-- ===== matriz dos planos (v1 = Plano V1 / de entrada; p1, p2, p3 = Planos 01, 02, 03) =====
-- valor NULL = não definido. Os nomes de campo em "a_confirmar" ainda não foram confirmados pelo Isaque/contrato:
-- o bot NÃO usa esses campos (diz que vai confirmar com a equipe).
create table if not exists public.planos_regras (
  plano text primary key check (plano in ('v1', 'p1', 'p2', 'p3')),
  nome text not null check (char_length(nome) between 1 and 80),
  diarias_mes numeric(4,1) check (diarias_mes is null or diarias_mes between 0 and 31),
  horas_por_diaria numeric(4,1) check (horas_por_diaria is null or horas_por_diaria between 0 and 24),
  posts_feed_semana numeric(4,1) check (posts_feed_semana is null or posts_feed_semana between 0 and 50),
  stories text check (stories is null or stories in ('nenhum', 'repost', 'ilimitados')),
  stories_obs text check (stories_obs is null or char_length(stories_obs) <= 200),
  design boolean,
  artes_tematicas boolean,
  drone boolean,
  analise_semanal boolean,
  reuniao_mensal boolean,
  revisoes_por_material int check (revisoes_por_material is null or revisoes_por_material between 0 and 20),
  inclusos jsonb not null default '[]'::jsonb check (jsonb_typeof(inclusos) = 'array'),
  nao_inclusos jsonb not null default '[]'::jsonb check (jsonb_typeof(nao_inclusos) = 'array'),
  a_confirmar jsonb not null default '[]'::jsonb check (jsonb_typeof(a_confirmar) = 'array'),
  observacoes text check (observacoes is null or char_length(observacoes) <= 1000),
  fontes text check (fontes is null or char_length(fontes) <= 1000),
  atualizado_por text check (atualizado_por is null or atualizado_por in ('isaque', 'ju', 'sistema')),
  updated_at timestamptz not null default now()
);

-- valores iniciais: itens Incluso/Não incluso dos Padrões do admin (PL_FAB e Cardápio "Plano de entrada"),
-- página "Planos" do site da equipe e o que o Isaque definiu em 03/12/2026. Cláusula 25 do contrato: texto não disponível -> A CONFIRMAR.
insert into public.planos_regras (plano, nome, diarias_mes, horas_por_diaria, posts_feed_semana, stories, stories_obs, design, artes_tematicas, drone, analise_semanal, reuniao_mensal, revisoes_por_material, inclusos, nao_inclusos, a_confirmar, fontes, atualizado_por) values
('v1', 'Plano V1 (de entrada)', 1, 2, 0, 'nenhum', 'O cliente posta; o Studio entrega os vídeos editados com legenda.', false, false, false, null, null, 1,
  '["1 captação por mês de até 2 h","3 vídeos de até 1 min ou 4 de até 30 s","Legenda pronta para cada vídeo","Tabela mensal de postagem por WhatsApp","Grupo com o videomaker em horário comercial","Edição simples com 1 ajuste por vídeo","Quem posta é o cliente"]',
  '["Drone","Horário adicional","Vídeo adicional","Gestão de perfil","Artes (pacote de 2 artes por mês é à parte)","Calendário anual de 12 datas (à parte)"]',
  '["stories","analise_semanal","reuniao_mensal"]',
  'Cardápio > Recorrente > Plano de entrada (Padrões do admin).', 'sistema'),
('p1', 'Plano 01', null, null, null, 'repost', 'Stories diários (até 4 por dia) e acompanhamento de repost.', false, null, false, false, true, 2,
  '["Stories diários (até 4 por dia)","Acompanhamento de repost","Diálogo constante com o cliente","Curadoria de imagem e identidade visual","Reunião mensal de resultados e alinhamento","Interação pontual com o público","Calendário mensal de postagens","Relatório mensal de métricas","Gestor de marca para curadoria visual"]',
  '["Análise semanal de desempenho","Diária mensal de captação","Postagens semanais no feed","Stories ilimitados","Drone","Design gráfico","Diárias autônomas em escritório ou obra"]',
  '["diarias_mes","horas_por_diaria","posts_feed_semana","stories","artes_tematicas","revisoes_por_material"]',
  'Padrões do admin (1º Pacote) e site da equipe (P1). Conflito: a proposta diz que a diária NÃO está inclusa e o site da equipe diz "1 diária mensal (até 3h)" e "postagem quinzenal (até 2 por mês)".', 'sistema'),
('p2', 'Plano 02', 1, 3, 1, 'repost', 'Stories diários (até 4 por dia), acompanhamento e repost. Não inclui stories ilimitados.', false, true, false, true, true, 2,
  '["Tudo do Plano 01","Análise semanal de desempenho","Postagens semanais no feed (1 por semana)","1 diária mensal de captação (até 3 h)","Curadoria de imagem e identidade visual com gestor de marca","Interação com o público + repost","Calendário mensal de conteúdos via app","Artes temáticas de datas comemorativas, feriados e aniversários"]',
  '["Estudo de marca e rebranding","Stories ilimitados","Drone","Design gráfico (convite, vaga, placa, folder e impresso são orçados à parte)","Diárias autônomas em escritório ou obra"]',
  '["revisoes_por_material"]',
  'Padrões do admin (2º Pacote), site da equipe (P2) e definição do Isaque em 03/12/2026.', 'sistema'),
('p3', 'Plano 03 (Completo)', 2, 3, 2, 'ilimitados', 'Stories ilimitados.', true, true, true, true, true, 2,
  '["Tudo do Plano 02","Estudo de marca e rebranding completo","Stories ilimitados","Cobertura com drone","2 diárias mensais de captação","Curadoria e prova social","Designer gráfico incluso","Fotos oficiais de projetos entregues","Diárias autônomas em escritório ou obra","Planejamento estratégico"]',
  '[]',
  '["horas_por_diaria","revisoes_por_material"]',
  'Padrões do admin (3º Pacote), site da equipe (P3) e definição do Isaque em 03/12/2026.', 'sistema')
on conflict (plano) do nothing;

-- ===== contrato da Clicksign no cadastro do cliente =====
alter table public.wa_clientes add column if not exists contrato_assinado_em timestamptz;
alter table public.wa_clientes add column if not exists vigencia_ate date;
alter table public.wa_clientes add column if not exists valor_mensal numeric(12,2) check (valor_mensal is null or valor_mensal >= 0);
alter table public.wa_clientes add column if not exists clicksign_id text check (clicksign_id is null or char_length(clicksign_id) <= 100);
alter table public.wa_clientes add column if not exists plano_status text check (plano_status is null or plano_status in ('confirmado', 'a_confirmar'));
alter table public.wa_clientes add column if not exists plano_alterado_por text check (plano_alterado_por is null or plano_alterado_por in ('isaque', 'ju', 'contrato'));
alter table public.wa_clientes add column if not exists plano_alterado_em timestamptz;
alter table public.wa_clientes add column if not exists rascunho boolean not null default false;   -- criado pelo contrato: ainda não recebe código nem cobrança
alter table public.wa_clientes add column if not exists contrato_info jsonb;   -- só os campos lidos do contrato (nunca o texto inteiro)

-- ===== novos tipos de alerta (a lista antiga continua valendo) =====
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano'));

alter table public.planos_regras enable row level security;
revoke all on public.planos_regras from anon, authenticated;

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

commit;

-- 6) o webhook da Clicksign libera o registro de "evento já recebido" quando precisa que a Clicksign tente de novo
create or replace function public.wa_del(p_secret text, p_tabela text, p_filtro jsonb)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if not public._email_ok(p_secret) then raise exception 'nao autorizado'; end if;
  if p_tabela not in ('onboarding_senhas', 'wa_contatos', 'wa_codigos', 'wa_eventos') then raise exception 'tabela'; end if;
  if p_filtro is null or p_filtro = '{}'::jsonb then raise exception 'filtro obrigatorio'; end if;
  execute format('delete from public.%I where %s', p_tabela, public._wa_where(p_filtro));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.wa_del(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.wa_del(text, text, jsonb) to anon;   -- o servidor chama com a anon + EMAIL_SECRET; sem o segredo, recusa
