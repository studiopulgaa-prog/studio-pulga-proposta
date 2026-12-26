-- Material enviado ao suporte → Drive do cliente (03/12/2026, fase B)
-- Rodar DEPOIS de db/2026-12-03_kb_respostas.sql. As listas abaixo já incluem as tabelas e alertas dos SQLs de 11/12 (equipe e pendências).
-- Só ADIÇÕES: tabela wa_midias (fila de fotos/vídeos/documentos de números verificados), tabela wa_drive_dias
-- (pastas Stories/AAAA-MM-DD já criadas no Drive + CONTEXTO.txt do dia) e dois tipos de alerta novos.
-- Acesso como o resto do WhatsApp: RLS ligada, nada para anon/authenticated; o servidor usa as funções wa_* com EMAIL_SECRET.
-- Nenhum arquivo fica no Supabase: só o registro (id da mídia na Meta, nome, situação, id do arquivo no Drive).
-- Reversão: db/2026-12-03_drive_midias_REVERSAO.sql
begin;

create table if not exists public.wa_midias (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.wa_clientes(id) on delete cascade,
  conversa_id uuid references public.wa_conversas(id) on delete set null,
  wa_message_id text unique not null check (char_length(wa_message_id) <= 200),
  wa_media_id text not null check (char_length(wa_media_id) <= 200),
  tipo text not null check (tipo in ('image', 'video', 'document')),
  mime text check (mime is null or char_length(mime) <= 120),
  nome_original text check (nome_original is null or char_length(nome_original) <= 240),
  legenda text check (legenda is null or char_length(legenda) <= 1000),
  dia date not null,                       -- dia do envio (horário de Brasília) = pasta Stories/AAAA-MM-DD
  n int not null default 1,                -- número do arquivo no dia, para o nome AAAA-MM-DD_HHMM_<cliente>_<n>.<ext>
  nome_arquivo text check (nome_arquivo is null or char_length(nome_arquivo) <= 240),
  tamanho bigint,
  status text not null default 'pendente' check (status in ('pendente', 'sem_pasta', 'enviado', 'falhou', 'desistiu')),
  tentativas int not null default 0,
  erro text check (erro is null or char_length(erro) <= 300),
  drive_file_id text check (drive_file_id is null or char_length(drive_file_id) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wa_midias_status_idx on public.wa_midias (status, created_at);
create index if not exists wa_midias_cliente_dia_idx on public.wa_midias (cliente_id, dia);
alter table public.wa_midias enable row level security;
revoke all on public.wa_midias from anon, authenticated;

create table if not exists public.wa_drive_dias (
  cliente_id uuid not null references public.wa_clientes(id) on delete cascade,
  dia date not null,
  pasta_id text check (pasta_id is null or char_length(pasta_id) <= 200),          -- pasta do cliente usada (para saber se mudou)
  stories_id text check (stories_id is null or char_length(stories_id) <= 200),
  dia_id text check (dia_id is null or char_length(dia_id) <= 200),
  contexto_id text check (contexto_id is null or char_length(contexto_id) <= 200),  -- CONTEXTO.txt no Drive
  contexto text check (contexto is null or char_length(contexto) <= 20000),
  nota jsonb not null default '{}'::jsonb check (jsonb_typeof(nota) = 'object'),     -- aviso no app: {conversa_id, id}
  updated_at timestamptz not null default now(),
  primary key (cliente_id, dia)
);
alter table public.wa_drive_dias enable row level security;
revoke all on public.wa_drive_dias from anon, authenticated;

-- ===== novos tipos de alerta: pasta do Drive não cadastrada / não consegui salvar no Drive
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio', 'lead', 'assinatura', 'duvida_conteudo'));

-- ===== acesso pelas funções wa_*
create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas','wa_midias','wa_drive_dias','wa_autorizacoes','os_pendencias','os_follow','wa_cobranca_tipo','wa_assinaturas']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

commit;
