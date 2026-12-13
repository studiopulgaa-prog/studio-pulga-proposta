-- Cobrança por tipo (mensalidade / projeto), 1 destinatário de cobrança por cliente e lembrete de assinatura da Clicksign (12/12/2026)
-- Só ADIÇÕES:
--   wa_contatos.recebe_cobranca: quem recebe a régua de cobrança (no máximo 1 por cliente). Sem ninguém marcado, vale o 1º responsável cadastrado.
--   wa_cobranca_tipo: tipo de uma cobrança do Asaas marcado no admin (mensalidade | projeto). Sem marcação, o tipo vem da descrição
--     ("site", "entrada" ou "aditivo" = projeto). Cobrança de projeto NUNCA fala em pausa dos serviços de marketing nem pausa o cliente.
--   wa_assinaturas: documentos da Clicksign esperando a assinatura do cliente (lembretes a cada 3 dias úteis, máximo 5, depois alerta).
--   etapas novas da régua: 'assinatura' não entra aqui (fica na tabela própria). Alerta novo: 'assinatura'.
-- Acesso como o resto do WhatsApp: RLS ligada, nada para anon/authenticated; o servidor usa as funções wa_* com EMAIL_SECRET.
-- Pode rodar mais de uma vez. Reversão: db/2026-12-12_cobranca_assinatura_REVERSAO.sql
begin;

-- ===== 1 destinatário de cobrança por cliente
alter table public.wa_contatos add column if not exists recebe_cobranca boolean not null default false;
create unique index if not exists wa_contatos_um_cobranca on public.wa_contatos (cliente_id) where recebe_cobranca;

-- ===== tipo da cobrança (marcado no admin)
create table if not exists public.wa_cobranca_tipo (
  asaas_payment_id text primary key check (asaas_payment_id ~ '^pay_[A-Za-z0-9]+$'),
  cliente_id uuid references public.wa_clientes(id) on delete cascade,
  tipo text not null check (tipo in ('mensalidade', 'projeto', 'auto')),   -- auto = volta a valer a descrição do Asaas
  atualizado_por text,
  updated_at timestamptz not null default now()
);
alter table public.wa_cobranca_tipo enable row level security;
revoke all on public.wa_cobranca_tipo from anon, authenticated;

-- ===== assinaturas pendentes na Clicksign
create table if not exists public.wa_assinaturas (
  envelope_id text primary key check (char_length(envelope_id) between 1 and 80),
  cliente_id uuid not null references public.wa_clientes(id) on delete cascade,
  documento text,                                  -- "contrato" ou "aditivo" (ou o nome do documento)
  signer_id text,
  signer_email text,
  status text not null default 'pendente' check (status in ('pendente', 'assinado', 'encerrado')),
  lembretes int not null default 0 check (lembretes between 0 and 20),
  ultimo_lembrete_em timestamptz,
  conversa_avisada_em timestamptz,
  alerta_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wa_assinaturas_cli_idx on public.wa_assinaturas (cliente_id, status);
alter table public.wa_assinaturas enable row level security;
revoke all on public.wa_assinaturas from anon, authenticated;

-- ===== alerta novo: 'assinatura' (5 lembretes sem assinar)
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio', 'lead', 'assinatura'));

-- ===== acesso pelas funções wa_* (lista atual + as 2 tabelas novas)
create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas','wa_midias','wa_drive_dias','wa_autorizacoes','os_pendencias','os_follow','wa_cobranca_tipo','wa_assinaturas']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

commit;

-- Conferência:
-- select column_name from information_schema.columns where table_name = 'wa_contatos' and column_name = 'recebe_cobranca';
-- select to_regclass('public.wa_cobranca_tipo'), to_regclass('public.wa_assinaturas'), public._wa_tabela_ok('wa_assinaturas');
