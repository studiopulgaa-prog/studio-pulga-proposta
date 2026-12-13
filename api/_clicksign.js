// api/_clicksign.js — integração com a Clicksign (API 3.0 + webhooks). Não é uma rota (o webhook entra por api/wa.js?r=clicksign).
// - Token SOMENTE em CLICKSIGN_TOKEN e segredo do webhook SOMENTE em CLICKSIGN_WEBHOOK_SECRET (Vercel). Nunca em código, log ou resposta.
// - Contrato finalizado: baixa o PDF assinado, extrai o texto AQUI no servidor (unpdf/pdf.js, sem serviço externo),
//   identifica CNPJ do contratante, plano, valor mensal, vigência e dia de vencimento, e grava em wa_clientes (casando pelo CNPJ).
// - Na dúvida, não chuta: plano = null + alerta "Confirme o plano de X".
import crypto from 'crypto';
import { um, ins, upd, del, agoraIso, alerta, mascCnpj } from './_wadb.js';
import { cnpjValido } from './_atendimento.js';
import { NOMES } from './_planos.js';

const BASE = 'https://app.clicksign.com/api/v3';   // produção (developers.clicksign.com: "Ambientes, autenticação e formato")
const STUDIO_CNPJS = ['68452427000164'];             // a contratada (Studio Pulga) nunca é o cliente
export const EVENTOS_FECHAMENTO = ['auto_close', 'close', 'document_closed'];
const MAX_PDF = 15 * 1024 * 1024;

export const tokenConfigurado = () => !!process.env.CLICKSIGN_TOKEN;
export const segredoConfigurado = () => !!process.env.CLICKSIGN_WEBHOOK_SECRET;

// ---------- assinatura do webhook (HMAC SHA256 do corpo cru, sem reformatar o JSON) ----------
// A Clicksign documenta "Content-Hmac: sha256=<hex>"; a página nova cita "x-clicksign-signature". Aceitamos os dois (hex ou base64).
export function hmacOk(cru, headers) {
  const seg = process.env.CLICKSIGN_WEBHOOK_SECRET; if (!seg) return false;
  const mac = crypto.createHmac('sha256', seg).update(Buffer.isBuffer(cru) ? cru : Buffer.from(String(cru || ''), 'utf8')).digest();
  const cand = [headers['content-hmac'], headers['x-clicksign-signature']].filter(Boolean).map((v) => String(v).trim().replace(/^sha256=/i, ''));
  for (const v of cand) {
    let rec = null;
    if (/^[0-9a-f]{64}$/i.test(v)) rec = Buffer.from(v, 'hex');
    else if (/^[A-Za-z0-9+/]{43}=$/.test(v)) rec = Buffer.from(v, 'base64');
    if (rec && rec.length === mac.length && crypto.timingSafeEqual(rec, mac)) return true;
  }
  return false;
}

// ---------- API 3.0 (JSON:API) ----------
async function api(caminho, corpo = null) {
  const tok = process.env.CLICKSIGN_TOKEN; if (!tok) return { ok: false, erro: 'falta a variável CLICKSIGN_TOKEN' };
  const url = BASE + caminho;
  for (const auth of [tok, 'Bearer ' + tok]) {   // a documentação atual pede o token puro; o "Bearer" fica de reserva
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const op = corpo ? { method: 'POST', headers: { Authorization: auth, Accept: 'application/vnd.api+json', 'Content-Type': 'application/vnd.api+json' }, body: JSON.stringify(corpo), signal: ctrl.signal }
        : { headers: { Authorization: auth, Accept: 'application/vnd.api+json' }, signal: ctrl.signal };
      const r = await fetch(url, op);
      if (r.status === 401 && auth === tok) continue;
      if (!r.ok) return { ok: false, erro: 'Clicksign respondeu ' + r.status, status: r.status };
      return { ok: true, j: await r.json().catch(() => ({})) };
    } catch (e) { return { ok: false, erro: e && e.name === 'AbortError' ? 'Clicksign não respondeu a tempo' : 'falha de conexão com a Clicksign' }; }
    finally { clearTimeout(t); }
  }
  return { ok: false, erro: 'token da Clicksign recusado (401)' };
}
const dados = (r) => (r.ok && r.j && Array.isArray(r.j.data) ? r.j.data : []);
// usados pelos lembretes de assinatura (api/_assinaturas.js): leitura e o pedido de reenvio do e-mail da Clicksign
export const csListar = async (caminho) => { const r = await api(caminho); return r.ok ? { ok: true, lista: dados(r) } : r; };
export const csNotificarSignatario = (envelopeId, signerId, mensagem) =>
  api(`/envelopes/${encodeURIComponent(envelopeId)}/signers/${encodeURIComponent(signerId)}/notifications`, { data: { type: 'notifications', attributes: mensagem ? { message: String(mensagem).slice(0, 500) } : {} } });
export const STUDIO_EMAIL = /studiopulga|studio\.pulga/i;
const arquivoAssinado = (d) => { const f = d && d.links && d.links.files; return (f && (f.signed || f.ziped_signed)) || (d && d.attributes && d.attributes.signed_file_url) || null; };

// só baixa de hosts da Clicksign / armazenamento dela (evita que o webhook nos faça buscar qualquer URL)
function hostPermitido(u) {
  try { const x = new URL(u); return x.protocol === 'https:' && (/(^|\.)clicksign\.com$/i.test(x.hostname) || /\.amazonaws\.com$/i.test(x.hostname)); }
  catch (e) { return false; }
}
export async function baixarPdf(u) {
  if (!hostPermitido(u)) return { ok: false, erro: 'endereço do arquivo não permitido' };
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(u, { signal: ctrl.signal, redirect: 'follow' });
    if (!r.ok) return { ok: false, erro: 'download ' + r.status };
    if (Number(r.headers.get('content-length') || 0) > MAX_PDF) return { ok: false, erro: 'arquivo grande demais' };
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > MAX_PDF) return { ok: false, erro: 'arquivo grande demais' };
    if (buf.slice(0, 5).toString('latin1') !== '%PDF-') return { ok: false, erro: 'o arquivo não é PDF' };
    return { ok: true, buf };
  } catch (e) { return { ok: false, erro: e && e.name === 'AbortError' ? 'download demorou demais' : 'falha no download' }; }
  finally { clearTimeout(t); }
}

// ---------- texto do PDF (no próprio servidor) ----------
export async function textoDoPdf(buf) {
  const { getDocumentProxy, extractText } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: true });
  return String(text || '').slice(0, 400000);
}

// ---------- leitura do contrato ----------
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');
function numBR(s) { const n = Number(String(s).replace(/[^\d,]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null; }
function addMeses(d, m) { const x = new Date(d); const dia = x.getUTCDate(); x.setUTCMonth(x.getUTCMonth() + m); if (x.getUTCDate() !== dia) x.setUTCDate(0); return x; }
const PLANO_RE = [['v1', /plano\s*v\s*-?\s*1\b|plano\s+de\s+entrada/g], ['p3', /plano\s*0?3\b|plano\s+completo/g], ['p2', /plano\s*0?2\b/g], ['p1', /plano\s*0?1\b/g]];
function qualPlano(trecho) { for (const [c, re] of PLANO_RE) { re.lastIndex = 0; if (re.test(trecho)) return c; } return null; }
// indicação forte de QUAL plano foi contratado (o contrato pode descrever todos os planos numa cláusula)
const FORTE = /(plano\s+(?:contratado|escolhido|selecionado|adquirido)|opt(?:a|ou|ando)\s+pelo|contrat(?:a|ou|ando)\s+o|aderi\w*\s+ao|\(\s*x\s*\)|\[\s*x\s*\]|[☒☑✔✓■])\s*[:\-–—]?\s*(?:o\s+)?(plano\s*(?:v\s*-?\s*1|0?[123]\b|completo|de\s+entrada))/g;

export function analisarContrato(texto, { assinadoEm = null } = {}) {
  const t = norm(texto), out = { cnpj: null, plano: null, confianca: null, trecho_plano: null, valor_mensal: null, vigencia_meses: null, vigencia_ate: null, dia_vencimento: null, nome_contratante: null, assinado_em: null };
  // CNPJ do CONTRATANTE (nunca o do Studio)
  const achados = [];
  const reC = /\b(\d{2})\.?(\d{3})\.?(\d{3})\/?(\d{4})-?(\d{2})\b/g; let m;
  while ((m = reC.exec(t))) {
    const d = m.slice(1).join(''); if (!cnpjValido(d) || STUDIO_CNPJS.includes(d)) continue;
    const antes = t.slice(Math.max(0, m.index - 400), m.index), ia = antes.lastIndexOf('contratante'), ib = antes.lastIndexOf('contratad');
    achados.push({ d, contratante: ia > -1 && ia >= ib, pos: m.index });
  }
  const unicos = [...new Set(achados.map((a) => a.d))], dosContr = [...new Set(achados.filter((a) => a.contratante).map((a) => a.d))];
  out.cnpj = dosContr.length === 1 ? dosContr[0] : unicos.length === 1 ? unicos[0] : null;
  if (out.cnpj) {   // nome do contratante: o que vem antes do CNPJ ("CONTRATANTE: Empresa X, inscrita no CNPJ...")
    const a = achados.find((x) => x.d === out.cnpj), orig = String(texto || '').replace(/\s+/g, ' ');
    const mm = /contratante\s*[:\-–]?\s*([^,;]{3,120}?)\s*,?\s*(?:pessoa juridica|inscrit|com sede|cnpj)/i.exec(norm(orig).slice(Math.max(0, a.pos - 400), a.pos + 20));
    if (mm) { const ini = norm(orig).indexOf(mm[1]); out.nome_contratante = ini > -1 ? orig.slice(ini, ini + mm[1].length).trim().slice(0, 120) : null; }
  }
  // plano
  const fortes = new Set(); let primeiroForte = null; FORTE.lastIndex = 0;
  while ((m = FORTE.exec(t))) { const c = qualPlano(m[2]); if (c) { fortes.add(c); if (primeiroForte == null) primeiroForte = m.index; } }
  const todos = new Set(); for (const [c, re] of PLANO_RE) { re.lastIndex = 0; if (re.test(t)) todos.add(c); }
  if (fortes.size === 1) { out.plano = [...fortes][0]; out.confianca = 'alta'; }
  else if (!fortes.size && todos.size === 1) { out.plano = [...todos][0]; out.confianca = 'media'; }
  if (out.plano) { const re = PLANO_RE.find((x) => x[0] === out.plano)[1]; re.lastIndex = 0; const mm = re.exec(t.slice(primeiroForte || 0)) || (re.lastIndex = 0, re.exec(t)); if (mm) { const p = (primeiroForte || 0) + mm.index; out.trecho_plano = t.slice(Math.max(0, p - 60), p + 80).trim(); } }
  else if (todos.size > 1 || fortes.size > 1) out.trecho_plano = 'vários planos citados: ' + [...(fortes.size ? fortes : todos)].join(', ');
  // valor mensal (R$ perto de "mensal"/"mensalidade"/"por mês")
  const valores = []; const reV = /r\$\s*([\d.]{1,9},\d{2})/g;
  while ((m = reV.exec(t))) { const viz = t.slice(Math.max(0, m.index - 140), m.index + 140); if (/mensal|mensalidade|por mes|ao mes|\/mes|cada mes/.test(viz)) valores.push({ v: numBR(m[1]), pos: m.index }); }
  const vu = [...new Set(valores.map((x) => x.v))];
  if (vu.length === 1) out.valor_mensal = vu[0];
  else if (vu.length > 1 && primeiroForte != null) { const perto = valores.filter((x) => Math.abs(x.pos - primeiroForte) < 600).map((x) => x.v); if (new Set(perto).size === 1) out.valor_mensal = perto[0]; }
  // vigência
  const vg = /(?:vigencia|vigorara|prazo de vigencia|prazo do contrato|prazo de duracao)[^.;]{0,140}?(\d{1,2})\s*(?:\([^)]{0,20}\)\s*)?mes(?:es)?/.exec(t);
  if (vg) out.vigencia_meses = Number(vg[1]);
  const vd = /(?:vigencia|vigorara|vigente)[^.;]{0,160}?ate\s+(?:o\s+dia\s+)?(\d{2})\/(\d{2})\/(\d{4})/.exec(t);
  // dia de vencimento (só 10 ou 20 entram no cadastro; outro dia fica registrado no extrato e vira alerta)
  const dv = /(?:vencimento|vencera|vencer|pagamento|pago|paga)[^.;]{0,90}?\bdia\s+(\d{1,2})\b/.exec(t) || /todo\s+(?:o\s+)?dia\s+(\d{1,2})\s+de\s+cada\s+mes/.exec(t);
  if (dv) out.dia_vencimento = Number(dv[1]);
  // data de assinatura: a do evento da Clicksign; sem ela, a última data do registro de assinaturas
  let ass = assinadoEm && !isNaN(Date.parse(assinadoEm)) ? new Date(assinadoEm) : null;
  if (!ass) { const ds = [...t.matchAll(/(\d{2})\/(\d{2})\/(\d{4})(?:[^\d]{1,6}(\d{2}):(\d{2}))?/g)].map((x) => Date.parse(`${x[3]}-${x[2]}-${x[1]}T${x[4] || '12'}:${x[5] || '00'}:00-03:00`)).filter((n) => !isNaN(n) && n <= Date.now() + 864e5); if (ds.length) ass = new Date(Math.max(...ds)); }
  out.assinado_em = ass ? ass.toISOString() : null;
  if (vd) out.vigencia_ate = `${vd[3]}-${vd[2]}-${vd[1]}`;
  else if (out.vigencia_meses && ass) out.vigencia_ate = addMeses(ass, out.vigencia_meses).toISOString().slice(0, 10);
  return out;
}

// ---------- grava no cadastro (casando pelo CNPJ) ----------
export async function aplicarContrato(info, { clicksignId = null, arquivo = null, origem = 'webhook', email = null, nomeArquivo = null, quem = null } = {}) {
  if (!info.cnpj) {
    await alerta('contrato', { resumo: `contrato assinado na Clicksign sem CNPJ identificado${nomeArquivo ? ' (' + String(nomeArquivo).slice(0, 80) + ')' : ''}: confira e cadastre o cliente` });
    return { ok: true, aplicado: false, motivo: 'sem_cnpj' };
  }
  let cli = await um('wa_clientes', { cnpj: info.cnpj });
  const extrato = { plano_lido: info.plano, confianca: info.confianca, trecho_plano: info.trecho_plano, valor_lido: info.valor_mensal, vigencia_meses: info.vigencia_meses, dia_vencimento_lido: info.dia_vencimento, arquivo: nomeArquivo ? String(nomeArquivo).slice(0, 120) : null, origem, lido_em: agoraIso() };
  const set = {
    contrato_assinado_em: info.assinado_em, vigencia_ate: info.vigencia_ate, valor_mensal: info.valor_mensal, clicksign_id: clicksignId ? String(clicksignId).slice(0, 100) : null,
    contrato_info: extrato, plano: info.plano || null, plano_status: info.plano ? 'confirmado' : 'a_confirmar', plano_alterado_por: 'contrato', plano_alterado_em: agoraIso(), updated_at: agoraIso(),
  };
  let novo = false;
  if (!cli) {
    novo = true;
    const nome = (info.nome_contratante || (nomeArquivo ? String(nomeArquivo).replace(/\.pdf$/i, '') : '') || 'Cliente ' + mascCnpj(info.cnpj)).slice(0, 120);
    cli = await ins('wa_clientes', { nome, cnpj: info.cnpj, email_responsavel: email || null, status: 'ativo', rascunho: true, vencimento_dia: [10, 20].includes(info.dia_vencimento) ? info.dia_vencimento : null, ...set });
    await alerta('contrato', { cliente_id: cli && cli.id, resumo: `cliente criado como rascunho pelo contrato da Clicksign: ${nome}. confira o cadastro (e-mail do responsável, Asaas e números) e tire do rascunho` });
  } else {
    if (cli.plano && info.plano && cli.plano !== info.plano && ['isaque', 'ju'].includes(cli.plano_alterado_por)) {
      await alerta('contrato', { cliente_id: cli.id, resumo: `o contrato novo de ${cli.nome} indica ${NOMES[info.plano]}, mas o plano estava como ${NOMES[cli.plano] || cli.plano} (escolhido à mão). confira` });
    }
    if (!cli.vencimento_dia && [10, 20].includes(info.dia_vencimento)) set.vencimento_dia = info.dia_vencimento;
    const antes = cli;
    cli = await upd('wa_clientes', { id: cli.id }, set);
    // cliente novo (parte 3): completa início/término se estiverem vazios e marca "Enviar contrato na Clicksign"
    try {
      const f = {};
      if (!antes.inicio_contrato && info.assinado_em) f.inicio_contrato = String(info.assinado_em).slice(0, 10);
      if (!antes.fim_contrato && info.vigencia_ate) f.fim_contrato = info.vigencia_ate;
      if (Object.keys(f).length && 'inicio_contrato' in antes) cli = (await upd('wa_clientes', { id: cli.id }, f)) || cli;
    } catch (e) { /* sem o SQL da ficha */ }
    try { const NV = await import('./_novo.js'); await NV.pendMarcar('isaque', cli.id, 'clicksign', true, 'contrato', true); } catch (e) { /* sem o SQL da parte 3 */ }
  }
  if (!info.plano) await alerta('plano_a_confirmar', { cliente_id: cli && cli.id, resumo: `Confirme o plano de ${cli ? cli.nome : 'cliente novo'} (o contrato não deixou claro qual é)` });
  if (info.dia_vencimento && ![10, 20].includes(info.dia_vencimento)) await alerta('contrato', { cliente_id: cli && cli.id, resumo: `o contrato de ${cli ? cli.nome : 'cliente'} fala em vencimento no dia ${info.dia_vencimento}; o cadastro só aceita dia 10 ou 20` });
  console.log('clicksign: contrato aplicado', mascCnpj(info.cnpj), info.plano || 'plano?', novo ? 'novo' : 'existente', quem || origem);
  return { ok: true, aplicado: true, novo, cliente_id: cli && cli.id, plano: info.plano, plano_nome: info.plano ? NOMES[info.plano] : null };
}

// ---------- documento finalizado (webhook) ----------
async function acharDocumentoNaApi(docKey, envelopeId) {
  if (!tokenConfigurado()) return null;
  const doEnvelope = async (eid) => { for (const d of dados(await api(`/envelopes/${encodeURIComponent(eid)}/documents`))) if (!docKey || d.id === docKey) return { d, eid }; return null; };
  if (envelopeId) { const r = await doEnvelope(envelopeId); if (r) return r; }
  for (let pg = 1; pg <= 3; pg++) {
    const L = dados(await api(`/envelopes?filter[status]=closed&page[size]=20&page[number]=${pg}`));
    for (const e of L) { const r = await doEnvelope(e.id); if (r) return r; }
    if (L.length < 20) break;
  }
  return null;
}
export async function processarDocumento({ doc = {}, envelopeId = null, ocorridoEm = null }) {
  const key = doc.key || doc.id || null;
  let url = doc.downloads && doc.downloads.signed_file_url, eid = envelopeId || doc.envelope_id || null, nome = doc.filename || null;
  if (!url || !hostPermitido(url)) {   // sem link direto (ou relativo): pega o link pelo envelope na API 3.0
    const a = await acharDocumentoNaApi(key, eid);
    if (a) { url = arquivoAssinado(a.d); eid = a.eid; nome = nome || (a.d.attributes && a.d.attributes.filename); }
  }
  if (!url) return { ok: false, erro: 'não achei o PDF assinado', tentarDeNovo: true };
  const b = await baixarPdf(url); if (!b.ok) return { ok: false, erro: b.erro, tentarDeNovo: true };
  let texto = '';
  try { texto = await textoDoPdf(b.buf); } catch (e) { console.error('clicksign pdf', e && e.message); return { ok: false, erro: 'não foi possível ler o PDF' }; }
  const info = analisarContrato(texto, { assinadoEm: doc.finished_at || ocorridoEm });
  const emails = (Array.isArray(doc.signers) ? doc.signers : []).map((s) => s && s.email).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '')));
  const email = emails.find((e) => !/studiopulga|studio\.pulga/i.test(e)) || null;
  return aplicarContrato(info, { clicksignId: eid || key, origem: 'webhook', email, nomeArquivo: nome });
}

// ---------- ficha do cliente: "Buscar contrato na Clicksign" (contratos já assinados) ----------
export async function buscarContratoDoCliente(cli, quem) {
  if (!tokenConfigurado()) return { ok: false, erro: 'falta a variável CLICKSIGN_TOKEN no Vercel' };
  const t0 = Date.now(), tempo = () => Date.now() - t0 < 45000;
  const toks = norm(cli.nome).split(/[^a-z0-9]+/).filter((x) => x.length >= 4 && !['studio', 'arquitetura', 'interiores', 'design', 'construtora', 'ltda', 'eireli', 'contrato', 'servicos', 'prestacao'].includes(x));
  const email = String(cli.email_responsavel || '').toLowerCase();
  const env = [];
  for (let pg = 1; pg <= 4 && tempo(); pg++) {
    const r = await api(`/envelopes?filter[status]=closed&page[size]=50&page[number]=${pg}`);
    if (!r.ok) { if (pg === 1) return { ok: false, erro: r.erro }; break; }
    const L = dados(r); env.push(...L); if (L.length < 50) break;
  }
  const porNome = env.filter((e) => { const n = norm(e.attributes && e.attributes.name); return toks.some((k) => n.includes(k)); });
  const cand = [...porNome];
  if (email) {   // os demais (mais recentes primeiro): confere o e-mail dos signatários
    for (const e of env.filter((x) => !porNome.includes(x)).slice(0, 25)) {
      if (!tempo() || cand.length >= 6) break;
      const S = dados(await api(`/envelopes/${encodeURIComponent(e.id)}/signers`));
      if (S.some((s) => String(s.attributes && s.attributes.email || '').toLowerCase() === email)) cand.push(e);
    }
  }
  let lidos = 0;
  for (const e of cand.slice(0, 6)) {
    if (!tempo()) break;
    for (const d of dados(await api(`/envelopes/${encodeURIComponent(e.id)}/documents`))) {
      const url = arquivoAssinado(d); if (!url || !tempo()) continue;
      const b = await baixarPdf(url); if (!b.ok) continue;
      let texto = ''; try { texto = await textoDoPdf(b.buf); } catch (er) { continue; }
      lidos++;
      const info = analisarContrato(texto, { assinadoEm: (e.attributes && (e.attributes.finished_at || e.attributes.modified)) || null });
      if (info.cnpj !== cli.cnpj) continue;
      const r = await aplicarContrato(info, { clicksignId: e.id, origem: 'busca', nomeArquivo: d.attributes && d.attributes.filename, quem });
      return { ...r, encontrado: true, envelope: (e.attributes && e.attributes.name) || null, plano_lido: info.plano, valor_mensal: info.valor_mensal, vigencia_ate: info.vigencia_ate };
    }
  }
  return { ok: true, encontrado: false, envelopes: env.length, candidatos: cand.length, lidos, tempo_esgotado: !tempo() };
}

// ---------- rota do webhook ----------
export async function webhook(req, res, corpoCru) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!segredoConfigurado()) return res.status(503).json({ ok: false, erro: 'webhook ainda não configurado' });   // sem segredo: não processa nada
  const cru = await corpoCru(req);
  if (!hmacOk(cru, req.headers || {})) { console.error('clicksign webhook: assinatura inválida'); return res.status(401).end(); }
  let b; try { b = JSON.parse(cru); } catch (e) { return res.status(400).end(); }
  const nome = b && b.event && b.event.name;
  if (!EVENTOS_FECHAMENTO.includes(nome)) return res.status(200).json({ ok: true, ignorado: nome || 'sem evento' });
  const doc = (b.document && typeof b.document === 'object') ? b.document : {};
  const key = doc.key || doc.id || (b.envelope && b.envelope.id) || null;
  if (!key) return res.status(200).json({ ok: true, ignorado: 'sem documento' });
  const idEvento = 'cs:' + key;
  if (!(await ins('wa_eventos', { id: idEvento.slice(0, 200), origem: 'clicksign' }, true))) return res.status(200).json({ ok: true, repetido: true });
  try {
    const envId = (b.envelope && b.envelope.id) || doc.envelope_id || null;
    if (envId) { try { await upd('wa_assinaturas', { envelope_id: envId }, { status: 'assinado', updated_at: agoraIso() }); } catch (e) { /* sem o SQL dos lembretes */ } }
    const r = await processarDocumento({ doc, envelopeId: (b.envelope && b.envelope.id) || null, ocorridoEm: b.event.occurred_at || null });
    if (!r.ok && r.tentarDeNovo) { await del('wa_eventos', { id: idEvento.slice(0, 200) }); return res.status(500).json({ ok: false }); }   // a Clicksign tenta de novo
    if (!r.ok) await alerta('contrato', { resumo: 'contrato finalizado na Clicksign, mas ' + r.erro + ': confira e cadastre o plano à mão' });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('clicksign processar', e && e.message);
    try { await del('wa_eventos', { id: idEvento.slice(0, 200) }); } catch (er) { /* fica para a próxima tentativa */ }
    return res.status(500).json({ ok: false });
  }
}

