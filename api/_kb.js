// api/_kb.js — base de respostas oficial do bot (tabela kb_respostas) e exceções combinadas por cliente. Não é uma rota.
// Nada do conteúdo fica no código: tudo vem do banco e é editável em Ajustes > Base de respostas.
import { get, um, ins, upd, del, agoraIso } from './_wadb.js';
import { CODIGOS } from './_planos.js';

// marcadores de exceção (o texto livre da ficha completa)
export const MARCADORES = {
  stories_sem_aprovacao: 'stories sem aprovação (pode postar sem pedir aprovação)',
  sem_marcar_arquitetos: 'não marcar @ de arquitetos, só menção oculta',
};

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const txt = (v, n) => String(v == null ? '' : v).replace(/\r/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, n);

// todas as linhas (admin). Sem o SQL novo: lista vazia + sem_sql
export async function kbTodas() {
  try { return { ok: true, lista: (await get('kb_respostas', {}, 'ordem asc', 300)) || [] }; }
  catch (e) { return { ok: true, lista: [], sem_sql: true }; }
}
// ativas que valem para o plano do cliente (planos vazio = todos). Plano desconhecido: só as que valem para todos.
export async function kbAtiva(plano) {
  let L = [];
  try { L = (await get('kb_respostas', { ativo: true }, 'ordem asc', 300)) || []; } catch (e) { return []; }
  return L.filter((r) => { const P = Array.isArray(r.planos) ? r.planos : []; return !P.length || (plano && P.includes(plano)); });
}
export async function kbPorChave(chave) {
  try { const r = await um('kb_respostas', { chave, ativo: true }); return r || null; } catch (e) { return null; }
}
// formato enxuto para a IA (sem ids)
// regra 1: a cláusula do contrato NUNCA vai para a IA
export const kbParaIA = (L) => L.map((r) => ({ tema: r.tema, resposta: r.resposta, sempre_passar_para_a_equipe: r.encaminhar || undefined }));

const PARADAS = new Set(['qual', 'quais', 'como', 'voces', 'voce', 'para', 'pra', 'que', 'tem', 'uma', 'umas', 'uns', 'por', 'com', 'sem', 'mais', 'isso', 'esse', 'essa', 'este', 'esta', 'aqui', 'ola', 'bom', 'boa', 'dia', 'tarde', 'noite', 'tudo', 'bem', 'obrigado', 'obrigada', 'ainda', 'quando', 'onde', 'porque', 'sobre', 'pode', 'posso', 'consigo', 'gostaria', 'queria', 'preciso', 'fazer', 'faz', 'fazem', 'tambem', 'muito', 'meu', 'minha', 'nosso', 'nossa', 'vai', 'vou', 'sim', 'nao']);
// busca por palavra-chave (sem IA): pontua palavras-chave, tema e pergunta de exemplo
// palavras genéricas não decidem o tema sozinhas ("trocar", "plano", "vídeo"...): valem só 1 ponto
const GENERICAS = new Set(['trocar', 'mudar', 'plano', 'video', 'enviar', 'mandar', 'material', 'equipe', 'foto', 'arquivo', 'pronto', 'entrega', 'posso pedir', 'acesso', 'notificacao', 'local', 'cidade', 'outro dia', 'demora', 'atendimento', 'responde', 'card', 'cartao', 'documento', 'qualidade', 'grade', 'limpar', 'som', 'sol', 'janela', 'escuro', 'alterar', 'gravar', 'pausa']);
// singular simples (revisões → revisao, vídeos → video) para comparar palavra com palavra
const sing = (w) => w.replace(/oes$/, 'ao').replace(/aes$/, 'ao').replace(/(?<=[a-z]{3})s$/, '');
const termos = (t) => norm(t).split(/[^a-z0-9]+/).filter(Boolean).map(sing);
// palavra-chave "kk" (uma ou mais palavras) aparece como palavra na pergunta (não vale pedaço: "upgrade" não contém "grade")
function contem(qT, kk) {
  const k = termos(kk); if (!k.length) return false;
  // palavra longa aceita outra terminação (aprovar → aprovo, gravação → gravacoes)
  const igual = (q, w) => q === w || (w.length >= 6 && q.length >= w.length - 2 && q.startsWith(w.slice(0, -2)));
  for (let i = 0; i + k.length <= qT.length; i++) if (k.every((w, j) => igual(qT[i + j], w))) return true;
  return false;
}
// tema da base para a pergunta: só devolve quando bate bem (pontuação ≥ 3); senão nenhum
export function buscarKb(L, pergunta, comNota = false) {
  const qT = termos(pergunta); if (!qT.length) return [];
  const pal = qT.filter((w) => w.length >= 3 && !PARADAS.has(w) && !GENERICAS.has(w));
  const out = L.map((r) => {
    let s = 0;
    for (const k of (Array.isArray(r.palavras) ? r.palavras : [])) {
      const kk = norm(k); if (!kk || !contem(qT, kk)) continue;
      s += GENERICAS.has(termos(kk).join(' ')) ? 1 : kk.includes(' ') ? 4 : 3;
    }
    const alvo = termos(r.tema + ' ' + (r.pergunta_exemplo || ''));
    for (const w of pal) if (alvo.includes(w)) s += 1;
    return { r, s };
  // tema sem palavras-chave cadastradas só tem o título/exemplo para bater: aí 2 palavras do título bastam
  }).filter((x) => x.s >= 3 || (x.s >= 2 && !(Array.isArray(x.r.palavras) && x.r.palavras.length))).sort((a, b) => b.s - a.s);
  return comNota ? out : out.map((x) => x.r);
}

// ---- edição (Ajustes > Base de respostas)
function lista(v, max, n) { return (Array.isArray(v) ? v : String(v || '').split(/[\n,]/)).map((x) => txt(x, n)).filter(Boolean).slice(0, max); }
export function validarKb(r) {
  if (!r || typeof r !== 'object') return { erro: 'dados' };
  const o = {
    tema: txt(r.tema, 80), pergunta_exemplo: txt(r.pergunta_exemplo, 300) || null, resposta: txt(r.resposta, 2000),
    clausula: txt(r.clausula, 60) || null, encaminhar: r.encaminhar === true, ativo: r.ativo !== false,
  };
  if (o.tema.length < 2) return { erro: 'escreva o tema' };
  if (o.resposta.length < 2) return { erro: 'escreva a resposta' };
  o.planos = (Array.isArray(r.planos) ? r.planos : []).filter((p) => CODIGOS.includes(p));
  o.palavras = lista(r.palavras, 40, 60).map((x) => x.toLowerCase());
  const ord = Number(r.ordem); o.ordem = Number.isInteger(ord) && ord >= 0 && ord <= 9999 ? ord : 100;
  return { dados: o };
}
export async function kbSalvar(u, r) {
  const v = validarKb(r); if (v.erro) return { ok: false, erro: v.erro };
  const d = { ...v.dados, atualizado_por: u, updated_at: agoraIso() };
  if (r.id) {
    if (!/^[0-9a-f-]{36}$/i.test(String(r.id))) return { ok: false, erro: 'id' };
    const x = await upd('kb_respostas', { id: r.id }, d);   // a "chave" (atalho do menu) não muda pelo admin
    return x ? { ok: true, item: x } : { ok: false, erro: 'resposta não encontrada' };
  }
  const x = await ins('kb_respostas', d);
  return x ? { ok: true, item: x } : { ok: false, erro: 'não foi possível salvar' };
}
export async function kbExcluir(id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return { ok: false, erro: 'id' };
  const r = await um('kb_respostas', { id }); if (!r) return { ok: false, erro: 'resposta não encontrada' };
  if (r.chave) return { ok: false, erro: 'esta resposta é usada pelo menu do WhatsApp: desative em vez de excluir' };
  await del('kb_respostas', { id }); return { ok: true };
}

// ---- exceções do cliente
export function excecoesDe(cli) {
  const M = Array.isArray(cli && cli.excecoes_marcadores) ? cli.excecoes_marcadores.filter((m) => MARCADORES[m]) : [];
  const t = cli && cli.excecoes ? String(cli.excecoes).slice(0, 1000) : '';
  return { marcadores: M, lista: M.map((m) => MARCADORES[m]), texto: t, tem: !!(M.length || t) };
}
export function validarExcecoes(b) {
  const M = (Array.isArray(b && b.marcadores) ? b.marcadores : []).filter((m) => MARCADORES[m]);
  return { excecoes_marcadores: [...new Set(M)], excecoes: txt(b && b.texto, 1000) || null };
}
