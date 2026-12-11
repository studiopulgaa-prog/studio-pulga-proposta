-- Equipe do cliente no suporte (11/12/2026, pacote pré-recesso, parte 2)
-- Rodar DEPOIS de db/2026-12-11_ficha_cliente.sql. Só ADIÇÕES:
--   wa_contatos.cargo; tabela wa_autorizacoes (pedido "o responsável autoriza este número como equipe");
--   tipos de alerta novos ('autorizacao', 'audio'); listas das funções wa_* já com as tabelas das partes 2 e 3
--   (e com as do Drive, que ainda não foi rodado: nome na lista sem a tabela existir não faz nada).
-- Acesso como o resto do WhatsApp: RLS ligada, nada para anon/authenticated; o servidor usa as funções wa_* com EMAIL_SECRET.
-- Reversão: db/2026-12-11_equipe_cliente_REVERSAO.sql
begin;

alter table public.wa_contatos add column if not exists cargo text check (cargo is null or char_length(cargo) <= 80);

create table if not exists public.wa_autorizacoes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.wa_clientes(id) on delete cascade,
  telefone text not null check (telefone ~ '^[0-9]{10,15}$'),            -- quem pediu para entrar
  nome_wa text check (nome_wa is null or char_length(nome_wa) <= 80),       -- nome que aparece no WhatsApp de quem pediu
  conversa_id uuid references public.wa_conversas(id) on delete set null,
  responsavel_tel text check (responsavel_tel is null or responsavel_tel ~ '^[0-9]{10,15}$'),
  status text not null default 'pendente' check (status in ('pendente', 'aprovada', 'recusada', 'expirada')),
  expira_em timestamptz not null default (now() + interval '24 hours'),
  respondido_em timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists wa_autorizacoes_cli_idx on public.wa_autorizacoes (cliente_id, status);
create index if not exists wa_autorizacoes_tel_idx on public.wa_autorizacoes (telefone, created_at);
alter table public.wa_autorizacoes enable row level security;
revoke all on public.wa_autorizacoes from anon, authenticated;

alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano', 'urgencia', 'drive_pasta', 'drive_falhou', 'autorizacao', 'audio'));

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras','kb_respostas','wa_midias','wa_drive_dias','wa_autorizacoes','os_pendencias']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

commit;
