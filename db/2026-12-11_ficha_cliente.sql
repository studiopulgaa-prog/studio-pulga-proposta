-- Ficha do cliente completa (11/12/2026, pacote pré-recesso, parte 1)
-- Só ADIÇÕES em wa_clientes + status novos ('onboarding' e 'rascunho'). valor_mensal e vigencia_ate já existem
-- (vigencia_ate vem do contrato da Clicksign; o término mostrado é fim_contrato, ou vigencia_ate se fim_contrato estiver vazio).
-- RLS da tabela não muda (já ligada; acesso só pelas funções wa_* com EMAIL_SECRET).
-- Reversão: db/2026-12-11_ficha_cliente_REVERSAO.sql
begin;

alter table public.wa_clientes
  add column if not exists nicho text check (nicho is null or nicho in ('arquiteto', 'loja', 'construtora', 'planejados', 'automacao', 'revestimento', 'materiais', 'outro')),
  add column if not exists inicio_contrato date,
  add column if not exists fim_contrato date,
  add column if not exists nome_fantasia text check (nome_fantasia is null or char_length(nome_fantasia) <= 160),
  add column if not exists razao_social text check (razao_social is null or char_length(razao_social) <= 200),
  add column if not exists endereco text check (endereco is null or char_length(endereco) <= 300),
  add column if not exists instagram text check (instagram is null or char_length(instagram) <= 80),
  add column if not exists email_financeiro text check (email_financeiro is null or char_length(email_financeiro) <= 200),
  add column if not exists nome_responsavel text check (nome_responsavel is null or char_length(nome_responsavel) <= 120),
  add column if not exists telefone_responsavel text check (telefone_responsavel is null or telefone_responsavel ~ '^[0-9]{10,15}$'),
  add column if not exists clicksign_url text check (clicksign_url is null or (char_length(clicksign_url) <= 500 and clicksign_url ~ '^https://')),
  add column if not exists proposta_id uuid references public.propostas(id) on delete set null;

-- status: os atuais (ativo, pausado, encerrado) continuam valendo; entram 'onboarding' (cliente novo) e 'rascunho'
alter table public.wa_clientes drop constraint if exists wa_clientes_status_check;
alter table public.wa_clientes add constraint wa_clientes_status_check check (status in ('onboarding', 'ativo', 'pausado', 'encerrado', 'rascunho'));

create index if not exists wa_clientes_fim_idx on public.wa_clientes (fim_contrato);

commit;
