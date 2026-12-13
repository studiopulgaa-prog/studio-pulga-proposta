-- Plano V1 e roteiro (testes do bot de 12/12/2026)
-- Em planos_regras (V1): tira "Roteiro pronto" do não incluso e inclui
-- "Auxílio, direcionamento, direção criativa e comandos de apoio na gravação" nos inclusos.
-- O bot nunca deve dizer "não tem roteiro" nem "o Studio dirige tudo".
-- Só mexe na linha do V1. Pode rodar mais de uma vez. Reversão: db/2026-12-12_v1_roteiro_REVERSAO.sql
begin;

update public.planos_regras
set nao_inclusos = (select coalesce(jsonb_agg(x order by n), '[]'::jsonb) from jsonb_array_elements(nao_inclusos) with ordinality t(x, n) where x #>> '{}' <> 'Roteiro pronto'),
    inclusos = case when inclusos @> '["Auxílio, direcionamento, direção criativa e comandos de apoio na gravação"]'::jsonb then inclusos
                    else inclusos || '["Auxílio, direcionamento, direção criativa e comandos de apoio na gravação"]'::jsonb end,
    updated_at = now(),
    atualizado_por = 'isaque'
where plano = 'v1';

commit;

-- Conferência:
-- select inclusos, nao_inclusos from public.planos_regras where plano = 'v1';
