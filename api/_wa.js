// api/_wa.js — WhatsApp Cloud API (Meta). Não é uma rota.
// Token e IDs vêm SOMENTE das variáveis do Vercel. Nunca vão para log, resposta ou commit.
// MODO SIMULAÇÃO (padrão): sem WHATSAPP_ATIVO=true nada sai para clientes; só o TESTE_WHATSAPP recebe de verdade. O resto fica registrado.
import crypto from 'crypto';
import { ins, upd, um, mascTel } from './_wadb.js';
import { formatarWA, partesWA, paramTemplate } from './_waformat.js';

export const GRAPH = 'https://graph.facebook.com/v23.0';
export const TEMPLATE_LANG = 'pt_BR';

export const soDigitos = (t) => String(t || '').replace(/\D/g, '');
export function normTel(t) {
  let d = soDigitos(t);
  if (/^\d{10,11}$/.test(d)) d = '55' + d;
  return /^\d{10,15}$/.test(d) ? d : '';
}
// No Brasil a Meta às vezes entrega o número sem o 9 do celular (55 13 9xxxx-xxxx -> 55 13 xxxx-xxxx).
export function variantesTel(t) {
  const d = normTel(t); if (!d) return [];
  const v = [d];
  if (/^55\d{2}9\d{8}$/.test(d)) v.push(d.slice(0, 4) + d.slice(5));
  if (/^55\d{2}[6-9]\d{7}$/.test(d)) v.push(d.slice(0, 4) + '9' + d.slice(4));
  return v;
}

export const ativo = () => process.env.WHATSAPP_ATIVO === 'true';
export const configurado = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
const teste = () => normTel(process.env.TESTE_WHATSAPP);
const ehTeste = (para) => { const t = teste(); return !!t && variantesTel(para).includes(t); };
export const ehNumeroTeste = ehTeste;   // só o número do TESTE_WHATSAPP (prévias)

export function assinaturaOk(corpoCru, cabecalho) {
  const seg = process.env.WHATSAPP_APP_SECRET;
  if (!seg || !cabecalho || !String(cabecalho).startsWith('sha256=')) return false;
  const esperado = 'sha256=' + crypto.createHmac('sha256', seg).update(corpoCru).digest('hex');
  const a = Buffer.from(String(cabecalho)), b = Buffer.from(esperado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function graph(caminho, corpo, metodo = 'POST') {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(`${GRAPH}/${caminho}`, {
      method: metodo, signal: ctrl.signal,
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, status: r.status, erro: (j && j.error && (j.error.error_user_msg || j.error.message)) || ('HTTP ' + r.status), codigo: j && j.error && j.error.code };
    return { ok: true, dados: j };
  } catch (e) {
    return { ok: false, erro: e && e.name === 'AbortError' ? 'tempo esgotado' : 'rede' };
  } finally { clearTimeout(t); }
}
export { graph };

// envia e registra em wa_mensagens. payload = parte específica do tipo (text / interactive / template)
// opções: origem, conversa_id, forcarSimulacao
// grava a mensagem; se o banco ainda não tem a coluna "autor" (SQL do Studio OS), grava sem ela
async function registrar(reg) {
  try { return await ins('wa_mensagens', reg); }
  catch (e) { if (reg.autor !== undefined) { const { autor, ...r2 } = reg; return ins('wa_mensagens', r2); } throw e; }
}
// texto digitado pela equipe (admin/app) sai como foi escrito; o resto passa pelo formatador central
const EQUIPE = new Set(['equipe_admin', 'equipe_app']);
function formatarPayload(tipo, payload) {
  if (tipo === 'text' && payload && payload.body) return { ...payload, body: formatarWA(payload.body).slice(0, 4096) };
  if (tipo === 'image' && payload && payload.caption) return { ...payload, caption: formatarWA(payload.caption).slice(0, 1024) };
  if (tipo === 'interactive' && payload && payload.body && payload.body.text) return { ...payload, body: { ...payload.body, text: formatarWA(payload.body.text).slice(0, 1024) } };
  return payload;
}
export async function enviar(para, tipo, payload, { origem = 'sistema', conversa_id = null, forcarSimulacao = false, autor } = {}) {
  const tel = normTel(para);
  if (!tel) return { ok: false, erro: 'telefone inválido' };
  if (!EQUIPE.has(origem)) payload = formatarPayload(tipo, payload);
  const real = configurado() && !forcarSimulacao && (ativo() || ehTeste(tel));
  const reg = { conversa_id, telefone: tel, direcao: 'out', origem, tipo, conteudo: payload, simulado: !real, status: real ? 'enviando' : 'simulado' };
  if (autor === 'isaque' || autor === 'ju') reg.autor = autor;
  if (!real) {
    try { await registrar(reg); } catch (e) { console.error('wa reg', e && e.message); }
    return { ok: true, simulado: true, motivo: !configurado() ? 'whatsapp_nao_configurado' : 'modo_simulacao' };
  }
  const r = await graph(`${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, { messaging_product: 'whatsapp', recipient_type: 'individual', to: tel, type: tipo, [tipo]: payload });
  const id = r.ok && r.dados && r.dados.messages && r.dados.messages[0] && r.dados.messages[0].id;
  try { await registrar({ ...reg, wa_message_id: id || null, status: r.ok ? 'sent' : 'failed', erro: r.ok ? null : String(r.erro).slice(0, 300) }); } catch (e) { console.error('wa reg', e && e.message); }
  if (!r.ok) console.error('wa envio', mascTel(tel), r.status, r.codigo, String(r.erro).slice(0, 160));
  return r.ok ? { ok: true, id } : { ok: false, erro: r.erro, codigo: r.codigo };
}

// ---- formatos
const corta = (s, n) => String(s == null ? '' : s).slice(0, n);
// espera a mensagem anterior ser entregue (status do webhook) antes da próxima; mínimo 1,2 s. Em simulação não espera.
export async function esperarEntrega(r, { min = 1200, max = 6000 } = {}) {
  if (!r || !r.id) return;
  const t0 = Date.now();
  while (Date.now() - t0 < max) {
    await new Promise((ok) => setTimeout(ok, 400));
    const m = await um('wa_mensagens', { wa_message_id: r.id }).catch(() => null);
    if (m && ['delivered', 'read', 'failed'].includes(m.status) && Date.now() - t0 >= min) return;
  }
}
// status dos modelos na Meta (APPROVED, PENDING...), com cache de 10 min: a versão _v2 só é usada depois de aprovada
let cacheStatus = { em: 0, mapa: null };
export async function statusModelos() {
  if (cacheStatus.mapa && Date.now() - cacheStatus.em < 10 * 60000) return cacheStatus.mapa;
  const r = await listarTemplates().catch(() => ({ ok: false }));
  const mapa = {}; if (r && r.ok) for (const t of r.lista || []) mapa[t.name] = t.status;
  cacheStatus = { em: Date.now(), mapa };
  return mapa;
}
export const _limparCacheStatus = () => { cacheStatus = { em: 0, mapa: null }; };
// texto: passa pelo formatador; acima de ~900 caracteres sai em 2 ou 3 mensagens, quebradas por blocos
export async function texto(para, corpo, op = {}) {
  if (op && EQUIPE.has(op.origem)) return enviar(para, 'text', { body: corta(corpo, 4000), preview_url: true }, op);
  // inteira: o atendimento junta a resposta do turno numa mensagem só (até 4000 caracteres); sem ela, quebra acima de ~700
  const partes = op && op.inteira ? [corta(corpo, 4000)] : partesWA(corta(corpo, 4000));
  let r = null;
  for (let i = 0; i < partes.length; i++) {
    if (i) await esperarEntrega(r);
    r = await enviar(para, 'text', { body: partes[i], preview_url: true }, op);
    if (!r || !r.ok) return r;
  }
  return r;
}

// imagem por link público (https), com legenda
export const imagem = (para, link, legenda, op) => enviar(para, 'image', { link, caption: legenda ? corta(legenda, 1024) : undefined }, op);

// lista interativa (menu). itens: [{id, titulo, descricao?}] (máx. 10)
export const lista = (para, { corpo, botao = 'ver opções', itens, cabecalho, rodape }, op) => enviar(para, 'interactive', {
  type: 'list',
  header: cabecalho ? { type: 'text', text: corta(cabecalho, 60) } : undefined,
  body: { text: corta(corpo, 1024) },
  footer: rodape ? { text: corta(rodape, 60) } : undefined,
  action: { button: corta(botao, 20), sections: [{ title: 'opções', rows: itens.slice(0, 10).map((i) => ({ id: corta(i.id, 200), title: corta(i.titulo, 24), description: i.descricao ? corta(i.descricao, 72) : undefined })) }] },
}, op);

// botões de resposta rápida (máx. 3, título até 20 letras). itens: [{id, titulo}]
export const botoes = (para, { corpo, itens }, op) => enviar(para, 'interactive', {
  type: 'button',
  body: { text: corta(corpo, 1024) },
  action: { buttons: itens.slice(0, 3).map((i) => ({ type: 'reply', reply: { id: corta(i.id, 256), title: corta(i.titulo, 20) } })) },
}, op);

// template aprovado. vars = ['texto 1', 'texto 2', ...] (corpo, na ordem {{1}}, {{2}}...). botaoUrl = sufixo da URL dinâmica (opcional)
// respostaRapida = payload do botão de resposta rápida (índice 1, depois do botão de link)
export const template = (para, nome, vars = [], { botaoUrl, respostaRapida, ...op } = {}) => {
  const components = [];
  if (vars.length) components.push({ type: 'body', parameters: vars.map((v) => ({ type: 'text', text: corta(paramTemplate(v), 900) })) });
  if (botaoUrl) components.push({ type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: corta(paramTemplate(botaoUrl), 500) }] });
  if (respostaRapida) components.push({ type: 'button', sub_type: 'quick_reply', index: botaoUrl ? '1' : '0', parameters: [{ type: 'payload', payload: corta(respostaRapida, 256) }] });
  return enviar(para, 'template', { name: nome, language: { code: TEMPLATE_LANG }, components }, op);
};

// marca como lida (o cliente vê os dois tiques azuis)
export async function marcarLida(waId) {
  if (!configurado() || !waId) return;
  await graph(`${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, { messaging_product: 'whatsapp', status: 'read', message_id: waId });
}

// status de entrega vindo do webhook
export async function atualizarStatus(st) {
  if (!st || !st.id) return;
  const set = { status: String(st.status || '').slice(0, 20) };
  if (st.errors && st.errors[0]) set.erro = String(st.errors[0].title || st.errors[0].message || '').slice(0, 300);
  try { await upd('wa_mensagens', { wa_message_id: st.id }, set); } catch (e) { console.error('wa status', e && e.message); }
}

// ---- templates (criados pela API; categoria UTILITY, pt_BR)
export async function listarTemplates() {
  if (!process.env.WHATSAPP_WABA_ID) return { ok: false, erro: 'falta WHATSAPP_WABA_ID' };
  if (!process.env.WHATSAPP_TOKEN) return { ok: false, erro: 'falta WHATSAPP_TOKEN' };
  const r = await graph(`${process.env.WHATSAPP_WABA_ID}/message_templates?fields=name,status,category,language,rejected_reason&limit=100`, null, 'GET');
  return r.ok ? { ok: true, lista: (r.dados && r.dados.data) || [] } : r;
}
export async function criarTemplate(t) {
  if (!process.env.WHATSAPP_WABA_ID || !process.env.WHATSAPP_TOKEN) return { ok: false, erro: 'falta WHATSAPP_WABA_ID ou WHATSAPP_TOKEN' };
  return graph(`${process.env.WHATSAPP_WABA_ID}/message_templates`, t);
}
