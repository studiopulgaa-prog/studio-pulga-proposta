-- Reversão de db/2026-12-12_padroes_planos.sql
-- Antes dela a tabela public.padroes estava vazia: apagar as duas linhas volta o admin para os "valores de fábrica" do código.
-- Propostas já enviadas não mudam.
begin;
delete from public.padroes where chave in ('planos_arquiteto', 'planos_loja');
commit;
