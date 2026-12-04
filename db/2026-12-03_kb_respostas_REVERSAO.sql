-- Reversão de db/2026-12-03_kb_respostas.sql (base de respostas + exceções combinadas).
-- ATENÇÃO: apaga a base de respostas (inclusive o que foi editado no admin), as exceções gravadas nos clientes
-- e os alertas de urgência. O aviso do recesso em wa_config fica (é editável em Ajustes; apague lá se quiser).
-- Volta as listas ao estado de db/2026-12-03_clicksign_planos.sql.
begin;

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
grant execute on function public.wa_del(text, text, jsonb) to anon;

create or replace function public._wa_tabela_ok(t text) returns boolean language sql immutable as $$
  select t = any (array['wa_clientes','wa_contatos','wa_codigos','wa_conversas','wa_mensagens','wa_regua_envios','wa_config','wa_alertas','wa_uso_ia','wa_eventos','onboarding_senhas','wa_push','wa_notas','planos_regras']);
$$;
revoke all on function public._wa_tabela_ok(text) from public, anon, authenticated;

delete from public.wa_alertas where tipo = 'urgencia';
alter table public.wa_alertas drop constraint if exists wa_alertas_tipo_check;
alter table public.wa_alertas add constraint wa_alertas_tipo_check check (tipo in ('handoff', 'bloqueio', 'ia_falhou', 'limite_ia', 'pausa', 'd10', 'd60', 'novo_numero', 'asaas_vinculo', 'erro_envio',
  'plano_a_confirmar', 'contrato', 'fora_do_plano', 'duvida_plano'));

alter table public.wa_clientes drop column if exists excecoes_marcadores;
alter table public.wa_clientes drop column if exists excecoes;
drop table if exists public.kb_respostas;

commit;
