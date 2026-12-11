-- Novo cliente a partir da proposta fechada (11/12/2026, pacote pré-recesso, parte 3)
-- Rodar DEPOIS de db/2026-12-11_equipe_cliente.sql. Só ADIÇÕES:
--   tabela os_pendencias (checklist de cadastro do cliente novo: Asaas, Conta Azul, Clicksign, onboarding, grupo/Trello);
--   wa_clientes.asaas_assinatura_id (evita criar assinatura duplicada);
--   onboarding_senhas: senha TEMPORÁRIA por cliente (cliente_id, expira_em, usos_max, usos, usado_em).
--     As senhas fixas por nicho continuam iguais (cliente_id e expira_em vazios, sem limite de usos);
--   funções onboarding_validar_senha(senha) e onboarding_marcar_uso(senha) para o site do formulário (anon pode chamar;
--     só devolvem nicho/link de UMA senha válida, nunca listam nada).
-- Reversão: db/2026-12-11_novo_cliente_REVERSAO.sql
begin;

create table if not exists public.os_pendencias (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.wa_clientes(id) on delete cascade,
  tipo text not null check (tipo in ('asaas', 'conta_azul', 'clicksign', 'onboarding', 'grupo')),
  feito_em timestamptz,
  feito_por text check (feito_por is null or feito_por in ('isaque', 'ju', 'contrato', 'sistema')),
  created_at timestamptz not null default now(),
  unique (cliente_id, tipo)
);
create index if not exists os_pendencias_abertas_idx on public.os_pendencias (feito_em, cliente_id);
alter table public.os_pendencias enable row level security;
revoke all on public.os_pendencias from anon, authenticated;

alter table public.wa_clientes add column if not exists asaas_assinatura_id text check (asaas_assinatura_id is null or asaas_assinatura_id ~ '^sub_[A-Za-z0-9]+$');

alter table public.onboarding_senhas add column if not exists cliente_id uuid references public.wa_clientes(id) on delete cascade;
alter table public.onboarding_senhas add column if not exists expira_em timestamptz;
alter table public.onboarding_senhas add column if not exists usos_max integer check (usos_max is null or usos_max between 1 and 100);
alter table public.onboarding_senhas alter column usos_max set default 1;   -- as senhas que já existem ficam sem limite (null)
alter table public.onboarding_senhas add column if not exists usos integer not null default 0;
alter table public.onboarding_senhas add column if not exists usado_em timestamptz;
create index if not exists onboarding_senhas_senha_idx on public.onboarding_senhas (senha);

-- senha válida: ativa e (fixa: sem cliente e sem validade) ou (temporária: dentro da validade e com uso sobrando)
-- devolve também 'chave' = a senha fixa do mesmo nicho (o formulário escolhe as perguntas por ela; as fixas já são públicas no site)
-- temporária vencida, já usada ou substituída: {ok:false, motivo:'expirada'}; senha que não existe: {ok:false}
create or replace function public.onboarding_validar_senha(p_senha text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select jsonb_build_object('ok', true, 'nicho', s.nicho, 'url', s.url_formulario, 'temporaria', s.cliente_id is not null,
             'chave', case when s.cliente_id is null then s.senha else (
               select f.senha from public.onboarding_senhas f
                where f.nicho = s.nicho and f.cliente_id is null and f.expira_em is null and f.ativo
                order by f.created_at limit 1) end)
      from public.onboarding_senhas s
     where p_senha is not null and char_length(p_senha) between 4 and 60 and s.senha = p_senha and s.ativo
       and (s.cliente_id is null and s.expira_em is null
            or s.expira_em > now() and s.usos < coalesce(s.usos_max, 1))
     order by s.cliente_id nulls last limit 1
  ), case when exists (select 1 from public.onboarding_senhas s
                        where p_senha is not null and char_length(p_senha) between 4 and 60 and s.senha = p_senha and s.cliente_id is not null)
          then jsonb_build_object('ok', false, 'motivo', 'expirada')
          else jsonb_build_object('ok', false) end);
$$;

-- marca o uso (só conta para a temporária; a fixa só confirma que é válida)
create or replace function public.onboarding_marcar_uso(p_senha text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare n int;
begin
  if p_senha is null or char_length(p_senha) not between 4 and 60 then return jsonb_build_object('ok', false); end if;
  update public.onboarding_senhas set usos = usos + 1, usado_em = now()
   where senha = p_senha and ativo and cliente_id is not null and expira_em > now() and usos < coalesce(usos_max, 1);
  get diagnostics n = row_count;
  if n > 0 then return jsonb_build_object('ok', true); end if;
  return jsonb_build_object('ok', exists (select 1 from public.onboarding_senhas where senha = p_senha and ativo and cliente_id is null and expira_em is null));
end $$;

revoke all on function public.onboarding_validar_senha(text) from public;
revoke all on function public.onboarding_marcar_uso(text) from public;
grant execute on function public.onboarding_validar_senha(text) to anon, authenticated;
grant execute on function public.onboarding_marcar_uso(text) to anon, authenticated;

commit;
