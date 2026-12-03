-- Reversão de db/2026-12-03_clicksign_planos.sql (Clicksign + regras dos planos).
-- ATENÇÃO: apaga a matriz dos planos, os dados de contrato gravados nos clientes, os clientes-rascunho criados pela Clicksign
-- e os alertas dos tipos novos. Os demais clientes, conversas e alertas ficam como estão.
begin;
-- volta o wa_del como era (sem wa_eventos)
create or replace function public.wa_del(p_secret text, p_tabela text, p_filtro jsonb)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n int;
begin
  if not public._email_ok(p_secret) then raise exception 'nao autorizado'; end if;
  if p_tabela not in ('onboarding_senhas', 'wa_contatos', 'wa_codigos') then raise exception 'tabela'; end if;
  if p_filtro is null or p_filtro = '{}'::jsonb then raise exception 'filtro obrigatorio'; end if;
  execute format('delete from public.%I where %s', p_tabela, public._wa_where(p_filtro));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.wa_del(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.wa_del(text, text, jsonb) to anon;   -- o servidor chama com a anon + EMAIL_SECRET; sem o segredo, recusa

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;
drop table if exists public.planos_regras;
delete from public.wa_alertas where tipo in ('plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano');
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio'));
delete from public.wa_clientes where rascunho = true;
alter table public.wa_clientes drop column if exists contrato_assinado_em;
alter table public.wa_clientes drop column if exists vigencia_ate;
alter table public.wa_clientes drop column if exists valor_mensal;
alter table public.wa_clientes drop column if exists clicksign_id;
alter table public.wa_clientes drop column if exists plano_status;
alter table public.wa_clientes drop column if exists plano_alterado_por;
alter table public.wa_clientes drop column if exists plano_alterado_em;
alter table public.wa_clientes drop column if exists rascunho;
alter table public.wa_clientes drop column if exists contrato_info;
commit;
