// api/_planos.js — matriz dos planos (tabela planos_regras: fonte única) e o resumo que vai para a IA. Não é uma rota.
// O bot só recebe o plano DO cliente verificado (nunca de outro), e só os campos já confirmados.
import { get, um, upd, config } from './_wadb.js';

export const CODIGOS = ['v1', 'p1', 'p2', 'p3'];
export const NOMES = { v1: 'Plano V1 (de entrada)', p1: 'Plano 01', p2: 'Plano 02', p3: 'Plano 03 (Completo)' };
export const CAMPOS = {
  diarias_mes: 'diárias de captação por mês', horas_por_diaria: 'horas por diária', posts_feed_semana: 'posts no feed por semana',
  stories: 'stories', design: 'design gráfico / artes sob demanda', artes_tematicas: 'artes temáticas de datas, feriados e aniversários',
  drone: 'drone', analise_semanal: 'análise semanal de desempenho', reuniao_mensal: 'reunião mensal', revisoes_por_material: 'revisões por material',
};
const NUM = ['diarias_mes', 'horas_por_diaria', 'posts_feed_semana', 'revisoes_por_material'];
const BOOL = ['design', 'artes_tematicas', 'drone', 'analise_semanal', 'reuniao_mensal'];

// regras que valem para todos os planos (editáveis em Ajustes > Regras dos planos; chave regras_comuns em wa_config)
export const REGRAS_COMUNS_PADRAO = `- atendimento da equipe: segunda a sexta, das 9h às 18h. recessos e feriados aparecem nos avisos do sistema.
- prazo de arte: até 10 dias úteis depois de receber todas as informações.
- aprovação pelo Trello + WhatsApp: no máximo 2 revisões, com o feedback reunido numa mensagem só; entrega final em até 3 dias úteis.
- no fim do contrato, o Drive fica disponível por 5 dias corridos depois do envio do link.`;

export const codigoValido = (c) => CODIGOS.includes(String(c || ''));

export async function regrasTodas() {
  const L = (await get('planos_regras', {}, 'plano asc', 10)) || [];
  return CODIGOS.map((c) => L.find((x) => x.plano === c)).filter(Boolean);
}

// texto curto e seguro para a IA: só o que está confirmado; o resto vira "a confirmar com a equipe"
export function resumoParaIA(r) {
  if (!r) return null;
  const pend = new Set(Array.isArray(r.a_confirmar) ? r.a_confirmar : []);
  const ok = {}, aConfirmar = [];
  for (const k of Object.keys(CAMPOS)) {
    if (pend.has(k) || r[k] == null) { aConfirmar.push(CAMPOS[k]); continue; }
    let v = r[k];
    if (BOOL.includes(k)) v = v ? 'incluso' : 'não incluso';
    else if (k === 'stories') v = (v !== 'nenhum' && r.stories_obs) ? r.stories_obs : { nenhum: 'não incluso', repost: 'repost / stories do dia a dia', ilimitados: 'ilimitados' }[v] + (r.stories_obs ? ' — ' + r.stories_obs : '');
    else if (NUM.includes(k)) v = Number(v);
    ok[CAMPOS[k]] = v;
  }
  return {
    plano: r.nome, confirmado: ok, a_confirmar_com_a_equipe: aConfirmar,
    itens_inclusos: (Array.isArray(r.inclusos) ? r.inclusos : []).slice(0, 25),
    nao_inclusos: (Array.isArray(r.nao_inclusos) ? r.nao_inclusos : []).slice(0, 25),
    observacoes: r.observacoes || undefined,
  };
}

// contexto do plano para o bot, a partir do cliente JÁ verificado (cli vem do contato verificado; nunca de texto do cliente)
export async function planoDoCliente(cli) {
  const comuns = await config('regras_comuns', REGRAS_COMUNS_PADRAO);
  const base = { regras_comuns: typeof comuns === 'string' && comuns.trim() ? comuns.slice(0, 3000) : REGRAS_COMUNS_PADRAO };
  if (!cli || !codigoValido(cli.plano) || cli.plano_status === 'a_confirmar') return { ...base, conhecido: false };
  let r = null;
  try { r = await um('planos_regras', { plano: cli.plano }); } catch (e) { r = null; }   // sem o SQL novo: plano desconhecido
  if (!r) return { ...base, conhecido: false };
  return { ...base, conhecido: true, codigo: cli.plano, regras: resumoParaIA(r) };
}

// ---- edição pelo admin (Ajustes > Regras dos planos)
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, n);
function lista(v, max, n) { return (Array.isArray(v) ? v : String(v || '').split('\n')).map((x) => txt(x, n)).filter(Boolean).slice(0, max); }
export function validarRegras(r) {
  if (!r || !codigoValido(r.plano)) return { erro: 'plano inválido' };
  const o = { nome: txt(r.nome, 80) || NOMES[r.plano] };
  for (const k of NUM) {
    if (r[k] === '' || r[k] == null) { o[k] = null; continue; }
    const n = Number(String(r[k]).replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > (k === 'revisoes_por_material' ? 20 : k === 'horas_por_diaria' ? 24 : 50)) return { erro: CAMPOS[k] + ': número inválido' };
    o[k] = k === 'revisoes_por_material' ? Math.round(n) : Math.round(n * 10) / 10;
  }
  if (r.stories && !['nenhum', 'repost', 'ilimitados'].includes(r.stories)) return { erro: 'stories: valor inválido' };
  o.stories = r.stories || null;
  o.stories_obs = txt(r.stories_obs, 200) || null;
  for (const k of BOOL) o[k] = r[k] === true || r[k] === 'sim' ? true : r[k] === false || r[k] === 'nao' ? false : null;
  o.inclusos = lista(r.inclusos, 40, 200);
  o.nao_inclusos = lista(r.nao_inclusos, 40, 200);
  o.a_confirmar = (Array.isArray(r.a_confirmar) ? r.a_confirmar : []).filter((k) => Object.prototype.hasOwnProperty.call(CAMPOS, k));
  o.observacoes = txt(r.observacoes, 1000) || null;
  return { plano: r.plano, dados: o };
}
export async function salvarRegras(u, r) {
  const v = validarRegras(r); if (v.erro) return { ok: false, erro: v.erro };
  const linha = await upd('planos_regras', { plano: v.plano }, { ...v.dados, atualizado_por: u, updated_at: new Date().toISOString() });
  return linha ? { ok: true, regras: linha } : { ok: false, erro: 'plano não encontrado (rode o SQL db/2026-12-03_clicksign_planos.sql)' };
}
