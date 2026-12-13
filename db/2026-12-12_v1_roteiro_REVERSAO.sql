-- Reversão de db/2026-12-12_v1_roteiro.sql (volta a linha do V1 como estava)
-- Tira o item novo dos inclusos e põe "Roteiro pronto" de volta no não incluso, antes de "Drone" (onde estava).
begin;

update public.planos_regras
set inclusos = (select coalesce(jsonb_agg(x order by n), '[]'::jsonb) from jsonb_array_elements(inclusos) with ordinality t(x, n)
                where x #>> '{}' <> 'Auxílio, direcionamento, direção criativa e comandos de apoio na gravação'),
    nao_inclusos = case when nao_inclusos @> '["Roteiro pronto"]'::jsonb then nao_inclusos else (
      select jsonb_agg(v order by o) from (
        select x as v, n * 10 as o from jsonb_array_elements(nao_inclusos) with ordinality t(x, n)
        union all
        select '"Roteiro pronto"'::jsonb, coalesce((select n * 10 - 5 from jsonb_array_elements(nao_inclusos) with ordinality t(x, n) where x #>> '{}' = 'Drone' limit 1), 100000)
      ) z) end,
    updated_at = now()
where plano = 'v1';

commit;
