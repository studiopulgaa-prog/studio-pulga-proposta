// api/_drive.js — material enviado ao suporte (foto, vídeo, documento) → Google Drive do cliente. Não é uma rota.
// Conta de serviço do Google (GOOGLE_SERVICE_ACCOUNT_JSON, variável Sensitive no Vercel). Ela só enxerga as pastas
// compartilhadas com o e-mail dela; não há delegação de domínio nem acesso ao Drive inteiro de ninguém.
// Caminho: <pasta do cliente>/Stories/AAAA-MM-DD/AAAA-MM-DD_HHMM_<cliente>_<n>.<ext> (+ CONTEXTO.txt do dia).
// Arquivo vai da Meta para o Drive em stream (nada inteiro na memória). Falhou: a rotina diária tenta de novo (até 3 vezes).
import crypto from 'crypto';
import { get, um, ins, upd, contar, agoraIso, alerta } from './_wadb.js';
import { GRAPH } from './_wa.js';

const ESCOPO = 'https://www.googleapis.com/auth/drive';   // só alcança o que foi compartilhado com a conta de serviço
const MAX_TENTATIVAS = 3;
const MAX_BYTES = 120 * 1024 * 1024;   // documento do WhatsApp vai até 100 MB
const PASTA_RE = /^[A-Za-z0-9_-]{15,120}$/;

// ---------- conta de serviço ----------
function credencial() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    const j = JSON.parse(raw);
    if (!j.client_email || !j.private_key) return null;
    return { email: String(j.client_email), chave: String(j.private_key).replace(/\\n/g, '\n') };
  } catch (e) { return null; }
}
export const driveConfigurado = () => !!credencial();
export const emailContaServico = () => { const c = credencial(); return c ? c.email : null; };   // e-mail não é segredo: é com ele que se compartilha a pasta

const b64url = (b) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
let TOKEN = { v: null, ate: 0 };
async function token() {
  if (TOKEN.v && Date.now() < TOKEN.ate - 60000) return TOKEN.v;
  const c = credencial(); if (!c) throw erroDrive('conta de serviço não configurada', false);
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = b64url(JSON.stringify({ iss: c.email, scope: ESCOPO, aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600 }));
  const ass = crypto.createSign('RSA-SHA256').update(cab + '.' + corpo).sign(c.chave);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: cab + '.' + corpo + '.' + b64url(ass) }).toString(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw erroDrive('login da conta de serviço recusado (' + r.status + ')', false);
  TOKEN = { v: j.access_token, ate: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return TOKEN.v;
}
function erroDrive(msg, tentarDeNovo = true) { const e = new Error(msg); e.tentarDeNovo = tentarDeNovo; return e; }

async function gapi(metodo, url, { json, headers = {}, body, sinal } = {}) {
  const h = { Authorization: 'Bearer ' + (await token()), ...headers };
  if (json !== undefined) h['Content-Type'] = 'application/json; charset=UTF-8';
  const r = await fetch(url, { method: metodo, headers: h, body: json !== undefined ? JSON.stringify(json) : body, signal: sinal });
  return r;
}
async function gjson(metodo, url, op) {
  const r = await gapi(metodo, url, op);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const motivo = (j && j.error && (j.error.errors && j.error.errors[0] && j.error.errors[0].reason)) || '';
    if (r.status === 404) throw erroDrive('pasta não encontrada ou não compartilhada com a conta de serviço', false);
    if (motivo === 'storageQuotaExceeded') throw erroDrive('a conta de serviço não pode guardar arquivos fora de um Drive compartilhado', false);
    if (r.status === 403) throw erroDrive('sem permissão na pasta (compartilhe como Editor com a conta de serviço)', false);
    throw erroDrive('Drive respondeu ' + r.status);
  }
  return j;
}
const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
const TODOS = 'supportsAllDrives=true';

// ID da pasta a partir do link colado na ficha (ou do próprio ID)
export function pastaId(link) {
  const s = String(link || '').trim(); if (!s) return null;
  let m = /\/folders\/([A-Za-z0-9_-]{15,120})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{15,120})/.exec(s);
  if (m) return m[1];
  return PASTA_RE.test(s) ? s : null;
}
export const linkPasta = (id) => 'https://drive.google.com/drive/folders/' + id;

async function garantirPasta(pai, nome) {
  const q = `'${pai}' in parents and name = '${nome.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const L = await gjson('GET', `${API}?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1&${TODOS}&includeItemsFromAllDrives=true`);
  if (L.files && L.files[0]) return L.files[0].id;
  const c = await gjson('POST', `${API}?fields=id&${TODOS}`, { json: { name: nome, mimeType: 'application/vnd.google-apps.folder', parents: [pai] } });
  return c.id;
}
// pastas Stories/AAAA-MM-DD do cliente naquele dia (guardadas em wa_drive_dias para não procurar de novo)
async function pastaDoDia(cli, dia) {
  const pasta = pastaId(cli.drive_url); if (!pasta) return null;
  let reg = await um('wa_drive_dias', { cliente_id: cli.id, dia });
  if (reg && reg.dia_id && reg.pasta_id === pasta) return reg;
  const stories = (reg && reg.pasta_id === pasta && reg.stories_id) || await garantirPasta(pasta, 'Stories');
  const diaId = await garantirPasta(stories, dia);
  const set = { pasta_id: pasta, stories_id: stories, dia_id: diaId, updated_at: agoraIso() };
  if (reg) reg = (await upd('wa_drive_dias', { cliente_id: cli.id, dia }, set)) || { ...reg, ...set };
  else reg = (await ins('wa_drive_dias', { cliente_id: cli.id, dia, ...set }, true)) || (await um('wa_drive_dias', { cliente_id: cli.id, dia }));
  return reg;
}

// ---------- Meta (Cloud API) ----------
async function infoMidiaMeta(mediaId) {
  if (!process.env.WHATSAPP_TOKEN) throw erroDrive('WhatsApp não configurado', false);
  const r = await fetch(`${GRAPH}/${encodeURIComponent(mediaId)}`, { headers: { Authorization: 'Bearer ' + process.env.WHATSAPP_TOKEN } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) throw erroDrive(r.status === 404 || r.status === 400 ? 'a Meta não tem mais este arquivo' : 'Meta respondeu ' + r.status, !(r.status === 404 || r.status === 400));
  return { url: j.url, mime: j.mime_type || null, tamanho: Number(j.file_size) || null };
}

// ---------- nomes ----------
const slug = (s) => String(s || 'cliente').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'cliente';
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/quicktime': 'mov', 'application/pdf': 'pdf', 'application/zip': 'zip' };
function extensao(row, mime) {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(String(row.nome_original || ''));
  if (m) return m[1].toLowerCase();
  return EXT[String(mime || row.mime || '').split(';')[0].trim()] || (row.tipo === 'image' ? 'jpg' : row.tipo === 'video' ? 'mp4' : 'bin');
}
const partesBR = (ms) => { const d = new Date(ms - 3 * 3600000); return { dia: d.toISOString().slice(0, 10), hhmm: d.toISOString().slice(11, 16).replace(':', '') }; };
export const diaBR = (ms = Date.now()) => partesBR(ms).dia;
async function numeroNoDia(row) {
  const L = (await get('wa_midias', { cliente_id: row.cliente_id, dia: row.dia }, 'created_at asc', 500)) || [];
  const i = L.findIndex((x) => x.id === row.id);
  return i >= 0 ? i + 1 : L.length + 1;
}

// ---------- fila ----------
// entra na fila (status pendente, ou sem_pasta se a ficha não tem a pasta); devolve a linha
export async function enfileirar({ cli, conv, msgId, media, legenda }) {
  const dia = diaBR();
  const semPasta = !pastaId(cli.drive_url);
  const row = await ins('wa_midias', {
    cliente_id: cli.id, conversa_id: conv ? conv.id : null, wa_message_id: String(msgId).slice(0, 200), wa_media_id: String(media.id).slice(0, 200),
    tipo: media.tipo, mime: media.mime ? String(media.mime).slice(0, 120) : null, nome_original: media.nome ? String(media.nome).slice(0, 240) : null,
    legenda: legenda ? String(legenda).slice(0, 1000) : null, dia, status: semPasta ? 'sem_pasta' : 'pendente',
  }, true);
  if (!row) return null;   // já estava na fila (webhook repetido)
  if (legenda) await anotarContexto(cli, dia, `legenda (${rotuloTipo(media.tipo, 1)}): ${legenda}`);
  if (semPasta) await alertarSemPasta(cli, conv);
  return row;
}
async function alertarSemPasta(cli, conv) {
  const aberto = await um('wa_alertas', { tipo: 'drive_pasta', cliente_id: cli.id, resolvido_em: null });
  if (!aberto) await alerta('drive_pasta', { cliente_id: cli.id, conversa_id: conv ? conv.id : null, resumo: `Cadastre a pasta do Drive de ${cli.nome}: ${cli.nome} mandou material pelo suporte e ele está esperando na fila` });
}

// envia uma linha da fila ao Drive. prazo = momento (ms) em que precisa parar
export async function processar(row, prazo) {
  const cli = await um('wa_clientes', { id: row.cliente_id });
  if (!cli) return { ok: false, erro: 'cliente' };
  if (!pastaId(cli.drive_url)) { await upd('wa_midias', { id: row.id }, { status: 'sem_pasta', updated_at: agoraIso() }); await alertarSemPasta(cli, null); return { ok: false, sem_pasta: true }; }
  if (!driveConfigurado()) { await upd('wa_midias', { id: row.id }, { status: 'pendente', erro: 'GOOGLE_SERVICE_ACCOUNT_JSON não configurada', updated_at: agoraIso() }); return { ok: false, erro: 'drive' }; }
  const tent = (row.tentativas || 0) + 1;
  const ctrl = new AbortController(); const restante = Math.max(5000, prazo - Date.now()); const tm = setTimeout(() => ctrl.abort(), restante);
  try {
    const reg = await pastaDoDia(cli, row.dia);
    const info = await infoMidiaMeta(row.wa_media_id);
    if (info.tamanho && info.tamanho > MAX_BYTES) throw erroDrive('arquivo maior que 120 MB', false);
    const n = await numeroNoDia(row);
    const hhmm = partesBR(Date.parse(row.created_at) || Date.now()).hhmm;
    const nome = `${row.dia}_${hhmm}_${slug(cli.nome)}_${n}.${extensao(row, info.mime)}`;
    const mime = info.mime || row.mime || 'application/octet-stream';
    // 1) abre a sessão de upload no Drive
    const s = await gapi('POST', `${UP}?uploadType=resumable&fields=id&${TODOS}`, { json: { name: nome, parents: [reg.dia_id] }, headers: { 'X-Upload-Content-Type': mime, ...(info.tamanho ? { 'X-Upload-Content-Length': String(info.tamanho) } : {}) }, sinal: ctrl.signal });
    const destino = s.headers.get('location');
    if (!s.ok || !destino) { await s.text().catch(() => ''); throw erroDrive(s.status === 404 ? 'pasta não encontrada ou não compartilhada com a conta de serviço' : 'Drive recusou o envio (' + s.status + ')', s.status !== 404 && s.status !== 403); }
    // 2) baixa da Meta e entrega ao Drive em stream
    const m = await fetch(info.url, { headers: { Authorization: 'Bearer ' + process.env.WHATSAPP_TOKEN }, signal: ctrl.signal });
    if (!m.ok || !m.body) throw erroDrive('download da Meta falhou (' + m.status + ')');
    const tam = info.tamanho || Number(m.headers.get('content-length')) || null;
    if (!tam) throw erroDrive('tamanho do arquivo desconhecido');
    const u = await fetch(destino, { method: 'PUT', headers: { 'Content-Type': mime, 'Content-Length': String(tam) }, body: m.body, duplex: 'half', signal: ctrl.signal });
    const j = await u.json().catch(() => ({}));
    if (!u.ok || !j.id) throw erroDrive('Drive não confirmou o arquivo (' + u.status + ')');
    await upd('wa_midias', { id: row.id }, { status: 'enviado', n, nome_arquivo: nome, tamanho: tam, mime, drive_file_id: String(j.id).slice(0, 200), tentativas: tent, erro: null, updated_at: agoraIso() });
    await resolverAlertaPasta(cli.id);
    await gravarContextoNoDrive(cli, row.dia).catch((e) => console.error('contexto drive', e && e.message));
    await avisoNoApp(cli, row.dia, row.conversa_id);
    return { ok: true, nome };
  } catch (e) {
    const tempo = e && e.name === 'AbortError';
    const msg = tempo ? 'tempo esgotado (arquivo grande): a rotina diária tenta de novo' : String((e && e.message) || 'erro').slice(0, 300);
    const desiste = tent >= MAX_TENTATIVAS || (e && e.tentarDeNovo === false && !tempo && !/não compartilhada|permissão|Drive compartilhado/.test(msg));
    await upd('wa_midias', { id: row.id }, { status: desiste ? 'desistiu' : 'falhou', tentativas: tent, erro: msg, updated_at: agoraIso() });
    console.error('drive', row.id, msg);
    if (desiste) {
      await alerta('drive_falhou', { cliente_id: cli.id, conversa_id: row.conversa_id, resumo: `Não consegui salvar no Drive um arquivo de ${cli.nome} (${rotuloTipo(row.tipo, 1)} de ${row.dia}): ${msg}. Peça o arquivo de novo ao cliente.` });
      await avisoNoApp(cli, row.dia, row.conversa_id);
    } else if (/não compartilhada|permissão|Drive compartilhado/.test(msg)) {
      const resumo = `Drive de ${cli.nome}: ${msg}`;   // um alerta por motivo (não repete enquanto estiver aberto)
      const abertos = (await get('wa_alertas', { tipo: 'drive_falhou', cliente_id: cli.id, resolvido_em: null }, null, 20)) || [];
      if (!abertos.some((x) => x.resumo === resumo)) await alerta('drive_falhou', { cliente_id: cli.id, conversa_id: row.conversa_id, resumo });
    }
    return { ok: false, erro: msg };
  } finally { clearTimeout(tm); }
}
async function resolverAlertaPasta(clienteId) {
  const L = (await get('wa_alertas', { tipo: 'drive_pasta', cliente_id: clienteId, resolvido_em: null }, null, 20)) || [];
  for (const a of L) await upd('wa_alertas', { id: a.id }, { resolvido_em: agoraIso() });
}

// processa o que está na fila até o prazo (rotina diária e depois de cadastrar a pasta)
export async function processarFila({ clienteId = null, prazo = Date.now() + 40000 } = {}) {
  const out = { enviados: 0, falhas: 0, sem_pasta: 0, restantes: 0 };
  const filtro = clienteId ? { cliente_id: clienteId } : {};
  let L = [];
  for (const st of ['pendente', 'falhou', 'sem_pasta']) L = L.concat((await get('wa_midias', { ...filtro, status: st }, 'created_at asc', 50)) || []);
  for (const row of L) {
    if (Date.now() > prazo - 8000) { out.restantes++; continue; }
    if (row.status === 'sem_pasta') { const c = await um('wa_clientes', { id: row.cliente_id }); if (!c || !pastaId(c.drive_url)) { out.sem_pasta++; continue; } }
    const r = await processar(row, prazo);
    if (r.ok) out.enviados++; else if (r.sem_pasta) out.sem_pasta++; else out.falhas++;
  }
  return out;
}

// ---------- CONTEXTO.txt (os 4 dados e as legendas, na pasta do dia) ----------
const horaBR = (ms = Date.now()) => new Date(ms - 3 * 3600000).toISOString().slice(11, 16);
export async function anotarContexto(cli, dia, linha) {
  const reg = await um('wa_drive_dias', { cliente_id: cli.id, dia });
  const cab = `${cli.nome} — material enviado pelo suporte em ${dia.split('-').reverse().join('/')}\n(onde · o que foi feito · quem: arquiteto e @ · se pode marcar)\n`;
  const atual = (reg && reg.contexto) || cab;
  const novo = (atual + `\n[${horaBR()}] ${String(linha).replace(/\s+/g, ' ').trim().slice(0, 600)}`).slice(-20000);
  if (reg) await upd('wa_drive_dias', { cliente_id: cli.id, dia }, { contexto: novo, updated_at: agoraIso() });
  else await ins('wa_drive_dias', { cliente_id: cli.id, dia, contexto: novo }, true);
  // se a pasta do dia já existe, atualiza o arquivo agora (sem segurar a resposta se falhar)
  if (reg && reg.dia_id && driveConfigurado()) await gravarContextoNoDrive(cli, dia).catch((e) => console.error('contexto drive', e && e.message));
}
async function gravarContextoNoDrive(cli, dia) {
  const reg = await um('wa_drive_dias', { cliente_id: cli.id, dia });
  if (!reg || !reg.dia_id || !reg.contexto) return;
  if (reg.contexto_id) {
    const r = await gapi('PATCH', `${UP}/${reg.contexto_id}?uploadType=media&${TODOS}`, { headers: { 'Content-Type': 'text/plain; charset=UTF-8' }, body: reg.contexto });
    if (r.ok) { await r.text().catch(() => ''); return; }
    await r.text().catch(() => '');
    if (r.status !== 404) throw erroDrive('CONTEXTO.txt: Drive respondeu ' + r.status);
  }
  const fronteira = 'sp' + crypto.randomBytes(8).toString('hex');
  const corpo = `--${fronteira}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: 'CONTEXTO.txt', parents: [reg.dia_id], mimeType: 'text/plain' })}\r\n--${fronteira}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${reg.contexto}\r\n--${fronteira}--`;
  const j = await gjson('POST', `${UP}?uploadType=multipart&fields=id&${TODOS}`, { headers: { 'Content-Type': 'multipart/related; boundary=' + fronteira }, body: corpo });
  await upd('wa_drive_dias', { cliente_id: cli.id, dia }, { contexto_id: String(j.id).slice(0, 200), updated_at: agoraIso() });
}

// ---------- aviso no app de atendimento: "Smart Touch enviou 3 vídeos — já no Drive" ----------
function rotuloTipo(t, n) { return t === 'video' ? (n === 1 ? 'vídeo' : 'vídeos') : t === 'image' ? (n === 1 ? 'foto' : 'fotos') : (n === 1 ? 'documento' : 'documentos'); }
const juntar = (L) => (L.length <= 1 ? L.join('') : L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1]);
export async function avisoNoApp(cli, dia, conversaId) {
  if (!conversaId) return;
  const L = (await get('wa_midias', { cliente_id: cli.id, dia }, 'created_at asc', 500)) || [];
  const ok = L.filter((x) => x.status === 'enviado'), esp = L.filter((x) => ['pendente', 'falhou', 'sem_pasta'].includes(x.status)), perd = L.filter((x) => x.status === 'desistiu');
  const cont = (arr) => juntar(['video', 'image', 'document'].map((t) => { const n = arr.filter((x) => x.tipo === t).length; return n ? `${n} ${rotuloTipo(t, n)}` : ''; }).filter(Boolean));
  const reg = await um('wa_drive_dias', { cliente_id: cli.id, dia });
  let texto = ok.length ? `${cli.nome} enviou ${cont(ok)} — já no Drive` + (reg && reg.dia_id ? `: ${linkPasta(reg.dia_id)}` : '') : `${cli.nome} enviou ${cont(L)}`;
  if (esp.length) texto += ok.length ? ` · ${esp.length} ainda na fila` : (L.some((x) => x.status === 'sem_pasta') ? ' — aguardando a pasta do Drive (cadastre na ficha do cliente)' : ' — enviando para o Drive');
  if (perd.length) texto += ` · ${perd.length} não foi para o Drive (peça de novo ao cliente)`;
  const nota = (reg && reg.nota) || {};
  try {
    if (nota.id && nota.conversa_id === conversaId) { await upd('wa_mensagens', { id: nota.id }, { conteudo: { texto } }); return; }
    const conv = await um('wa_conversas', { id: conversaId });
    const m = await ins('wa_mensagens', { conversa_id: conversaId, telefone: conv ? conv.telefone : null, direcao: 'out', origem: 'sistema', tipo: 'nota', conteudo: { texto }, interno: true, status: 'interno', simulado: true });
    if (m && reg) await upd('wa_drive_dias', { cliente_id: cli.id, dia }, { nota: { conversa_id: conversaId, id: m.id } });
  } catch (e) { console.error('aviso drive', e && e.message); }
}

// ---------- os 4 dados (onde, o que foi feito, quem, se pode marcar) ----------
const N = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const CIDADES = /\b(praia grande|santos|sao vicente|guaruja|cubatao|mongagua|itanhaem|peruibe|bertioga|sao paulo|riviera|ilhabela|ubatuba|caraguatatuba|sao sebastiao)\b/;
const LUGAR = /\b(obra|apartamento|apto|ap\b|casa|loja|condominio|edificio|residencial|bairro|showroom|escritorio|cidade|endereco|rua|avenida|av\b)/;
const QUEM = /@[a-z0-9._]{2,}|\barquitet|\barq\.|\bescritorio de\b|\bdesigner\b/;
const MARCAR = /\b(pode marcar|nao (pode )?marcar|sem marcar|marca(r)? sim|pode sim marcar|nao marca|marcacao|marcar)\b/;
const OQUE = /\b(foi feito|fizemos|reforma|instala|montagem|entrega|acabamento|pintura|moveis|marcenaria|ilumina|revestimento|antes e depois|execucao|automa|cozinha|banheiro|sala|quarto|fachada|piso|porcelanato|planejad|gesso|forro|cortina|persiana|paisagismo|area gourmet|varanda|lavabo)/;
export function dadosEncontrados(textos) {
  const t = N((Array.isArray(textos) ? textos : [textos]).join(' \n '));
  return { onde: CIDADES.test(t) || LUGAR.test(t), oque: OQUE.test(t), quem: QUEM.test(t), marcar: MARCAR.test(t) };
}
export const NOMES_DADOS = { onde: 'onde foi (obra e cidade)', oque: 'o que foi feito', quem: 'quem é o arquiteto (e o @)', marcar: 'se pode marcar' };
export const faltando = (d) => Object.keys(NOMES_DADOS).filter((k) => !d[k]);

export async function contarFila(clienteId) {
  try { return { sem_pasta: await contar('wa_midias', { cliente_id: clienteId, status: 'sem_pasta' }), fila: await contar('wa_midias', { cliente_id: clienteId, status: 'pendente' }) }; } catch (e) { return null; }
}
