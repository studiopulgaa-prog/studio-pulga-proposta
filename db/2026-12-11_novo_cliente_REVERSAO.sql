-- Reversão de db/2026-12-11_novo_cliente.sql (parte 3). Apaga as senhas temporárias e o checklist de cadastro.
begin;
drop function if exists public.onboarding_marcar_uso(text);
drop function if exists public.onboarding_validar_senha(text);
delete from public.onboarding_senhas where cliente_id is not null;
drop index if exists public.onboarding_senhas_senha_idx;
alter table public.onboarding_senhas drop column if exists usado_em;
alter table public.onboarding_senhas drop column if exists usos;
alter table public.onboarding_senhas drop column if exists usos_max;
alter table public.onboarding_senhas drop column if exists expira_em;
alter table public.onboarding_senhas drop column if exists cliente_id;
alter table public.wa_clientes drop column if exists asaas_assinatura_id;
drop table if exists public.os_pendencias;
commit;
