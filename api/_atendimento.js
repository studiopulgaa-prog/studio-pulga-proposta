// api/_atendimento.js — fluxo de cada mensagem recebida no WhatsApp (identificação, menu, IA, handoff). Não é uma rota.
// Regra de ouro: financeiro e dados do contrato só para número VERIFICADO com perfil "responsavel". Isso é checado aqui, no código.
import crypto from 'crypto';
import { AsyncLocalStorage } from 'async_hooks';
import { get, um, ins, upd, contar, agoraIso, primeiraVez, config, alerta, mascTel, mascEmail } from './_wadb.js';
import { rpc } from './_email.js';
import { texto as waTexto, lista as waLista, botoes as waBotoes, template as waTemplate, imagem as waImagem, marcarLida, normTel, variantesTel, ehNumeroTeste, statusModelos } from './_wa.js';
import { previa } from './_previa.js';
import { csNotificarSignatario, tokenConfigurado as tokenCs } from './_clicksign.js';
import { diasUteisDesde } from './_assinaturas.js';
import { enviarEmail, emailValido, esc } from './_resend.js';
import { responderIA, iaLigada, iaConfig, limparSaida, pedeHumano } from './_waia.js';
import { kbAtiva, kbPorChave, kbParaIA, excecoesDe, buscarKb } from './_kb.js';
import { abertosDoCliente, pixCopiaCola, notaFiscal, ultimosPagos, pagamento as pagamentoAsaas, brl, dataBR, asaasConfigurado, estaPago } from './_asaas.js';
import { dadosPagamento, resumoCobranca } from './_pagdados.js';
import { pushMensagem, notificar, previaSegura } from './_push.js';
import { planoDoCliente, NOMES as NOMES_PLANO } from './_planos.js';
import * as DR from './_drive.js';
import { TEMPLATES as MODELOS_META } from './_watextos.js';
import { DICAS_MENU, DICAS_PADRAO, PASSOS_CAMERA, MENU_FINANCEIRO, MENU_GRAVACAO, MENU_COMO, MENU_PLANO, MENU_MATERIAL, MENU_RECESSO, MENU_CAMERA, MENU_PADRAO, MENU_CLIENTE, MENU_VISITANTE, HORARIO_PADRAO, WHATSAPP_COMERCIAL_PADRAO, SITE_STUDIO, COMO_TRABALHAR_URL } from './_watextos.js';

const H = 3600 * 1000;
const REVALIDAR_DIAS = 90;
const MAX_TENTATIVAS = 3, MAX_CODIGOS_DIA = 3, MAX_IA_HORA = 30;

// ---------- utilidades ----------
export function cnpjValido(c) {
  const d = String(c || '').replace(/\D/g, '');
  if (!/^\d{14}$/.test(d) || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (n) => { const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = pesos.reduce((a, p, i) => a + p * +d[i], 0); const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return calc(12) === +d[12] && calc(13) === +d[13];
}
// CPF: 11 dígitos com os 2 dígitos verificadores
export function cpfValido(c) {
  const d = String(c || '').replace(/\D/g, '');
  if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +d[9] && dv(10) === +d[10];
}
// documento do cliente: CPF (11) ou CNPJ (14), sempre só números (a coluna continua se chamando "cnpj")
export const docValido = (c) => cpfValido(c) || cnpjValido(c);
const hashCodigo = (codigo, tel) => crypto.createHmac('sha256', process.env.EMAIL_SECRET || '').update(`${tel}:${codigo}`).digest('hex');
const primeiro = (n) => { const p = String(n || '').trim().split(/\s+/)[0] || ''; return p ? p.charAt(0).toLowerCase() + p.slice(1) : ''; };
const preenche = (t, v) => String(t || '').replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? v[k] : ''));
// relógio: no "Testar o bot" dá para simular uma data só dentro daquela simulação (AsyncLocalStorage);
// mensagens reais que chegarem ao mesmo tempo usam sempre a hora de agora
const RELOGIO = new AsyncLocalStorage();
const agoraMs = () => { const st = RELOGIO.getStore(); return st && st.ms != null ? st.ms : Date.now(); };
const diaBR = (ms = agoraMs()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
function partesBR(ms = agoraMs()) {
  const o = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(new Date(ms)).forEach((p) => { o[p.type] = p.value; });
  return { dia: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), hora: Number(o.hour) % 24 };
}
async function avisosAtivos(ms = agoraMs()) {
  const L = await config('avisos', []);
  const hoje = diaBR(ms);
  return (Array.isArray(L) ? L : []).filter((a) => a && a.inicio <= hoje && hoje <= (a.fim || a.inicio));
}
// feriados nacionais (lei): fixos + Sexta-feira Santa (Páscoa - 2). O recesso e outros fechamentos ficam em Ajustes > avisos.
function pascoa(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(Date.UTC(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
}
const FERIADOS_CACHE = {};
export function feriadosNacionais(y) {
  if (FERIADOS_CACHE[y]) return FERIADOS_CACHE[y];
  const L = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'].map((md) => `${y}-${md}`);
  const sexta = new Date(pascoa(y).getTime() - 2 * 864e5).toISOString().slice(0, 10);
  return (FERIADOS_CACHE[y] = new Set([...L, sexta]));
}
const ehFeriado = (d) => feriadosNacionais(+d.slice(0, 4)).has(d);
export async function dentroHorario(ms = agoraMs()) {
  const h = await config('horario', HORARIO_PADRAO);
  const { dia, hora } = partesBR(ms);
  if (ehFeriado(diaBR(ms))) return false;
  if ((await avisosAtivos(ms)).some((a) => a.fechado !== false)) return false;
  return (h.dias || HORARIO_PADRAO.dias).includes(dia) && hora >= (h.inicio ?? 9) && hora < (h.fim ?? 18);
}
// quando o atendimento volta: próximo dia de atendimento que não esteja num aviso "fechado" (feriado/recesso)
const NOME_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export async function proximaAbertura(ms = agoraMs()) {
  const h = await config('horario', HORARIO_PADRAO);
  const dias = (h && h.dias) || HORARIO_PADRAO.dias, ini = (h && h.inicio) ?? 9, fim = (h && h.fim) ?? 18;
  const L = await config('avisos', []);
  const AV = (Array.isArray(L) ? L : []).filter((a) => a && a.fechado !== false && a.inicio);
  const fechado = (d) => ehFeriado(d) || AV.some((a) => a.inicio <= d && d <= (a.fim || a.inicio));
  const hora = partesBR(ms).hora;
  for (let i = 0; i <= 60; i++) {
    const t = ms + i * 864e5, d = diaBR(t), dia = partesBR(t).dia;
    if (!dias.includes(dia) || fechado(d) || (i === 0 && hora >= fim)) continue;
    if (i === 0 && hora >= ini) return { dia: d, texto: 'agora' };
    const dd = d.slice(8, 10) + '/' + d.slice(5, 7);
    return { dia: d, texto: i === 0 ? `hoje a partir das ${ini}h` : i === 1 ? `amanhã (${dd}) a partir das ${ini}h` : `${dia === 0 || dia === 6 ? 'no' : 'na'} ${NOME_DIA[dia]}, ${dd}, a partir das ${ini}h` };
  }
  return { dia: null, texto: 'no próximo dia útil' };
}
const quandoVolta = async () => (await proximaAbertura()).texto;
// prazo de retorno da equipe (para o alerta): dentro do horário, hoje até o fim do expediente; fora, o próximo dia útil
const NOME_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export async function prazoRetorno(ms = agoraMs()) {
  const h = await config('horario', HORARIO_PADRAO), fim = (h && h.fim) ?? 18;
  const dd = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
  if (await dentroHorario(ms)) { const d = diaBR(ms); return `hoje (${NOME_CURTO[partesBR(ms).dia]}, ${dd(d)}) até ${fim}h`; }
  const pa = await proximaAbertura(ms);
  if (!pa.dia) return 'no próximo dia útil';
  const dia = new Date(pa.dia + 'T12:00:00Z').getUTCDay();
  return `${NOME_CURTO[dia]}, ${dd(pa.dia)}, até ${fim}h`;
}
// resumo curto (até ~90 caracteres, sem cortar palavra) e sem quebra de linha, para parâmetro de modelo
export function resumoCurto(t, max = 90) {
  const s = String(t || '').replace(/[\n\t\r]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (s.length <= max) return s;
  const c = s.slice(0, max - 1); const i = c.lastIndexOf(' ');
  return (i > max * 0.6 ? c.slice(0, i) : c).replace(/[\s,.;:]+$/, '') + '…';
}
// recesso/feriado fechado agora: { aviso, volta: 'dd/mm' do primeiro dia de atendimento depois dele }
export async function recessoAtivo() {
  const av = (await avisosAtivos()).find((a) => a.fechado !== false);
  if (!av) return null;
  const pa = await proximaAbertura();
  return { aviso: av, volta: pa.dia ? pa.dia.slice(8, 10) + '/' + pa.dia.slice(5, 7) : 'no próximo dia útil' };
}
// aviso curto de recesso: o nome vem do texto do aviso em Ajustes (sem o trecho da volta) e a data aparece uma vez só
function textoRecessoFora(av, pa) {
  const nome = String((av && av.texto) || '').split(/[:;,.(\n—–|]| - |\bvoltamos\b/i)[0].trim().toLowerCase();
  const recesso = /^recesso\b/.test(nome) && !/\d/.test(nome) ? nome : 'recesso';
  let volta = 'no próximo dia útil';
  if (pa.dia) { const d = new Date(pa.dia + 'T12:00:00Z').getUTCDay(); volta = `${d === 0 || d === 6 ? 'no' : 'na'} *${NOME_DIA[d]}, ${pa.dia.slice(8, 10)}/${pa.dia.slice(5, 7)}*`; }
  return txt('recesso_fora', { recesso, volta });
}
// texto de "vou chamar a equipe" conforme o momento (horário, fora do horário, recesso)
async function textoHandoff(conv = null) {
  // fora do horário/recesso: se a conversa já recebeu o aviso deste período, não repete horário e data
  if (conv && conv.id && !(await dentroHorario())) {
    const c = await um('wa_conversas', { id: conv.id }).catch(() => null);
    const pa = await proximaAbertura();
    if (c && (avisoRecente(c.estado_fluxo) || (pa.dia && (c.estado_fluxo || {}).fora_aviso === pa.dia && !(c.estado_fluxo || {}).fora_aviso_em))) return txt('handoff_curto');
  }
  const rc = await recessoAtivo(); if (rc) return txt('handoff_recesso', { volta: rc.volta });
  return (await dentroHorario()) ? txt('handoff') : txt('handoff_fora', { quando: await quandoVolta() });
}
export async function horarioTexto() {
  const h = (await config('horario', HORARIO_PADRAO)) || HORARIO_PADRAO, d = (h.dias || HORARIO_PADRAO.dias).slice().sort();
  const dias = d.length >= 7 ? 'todos os dias' : d.join() === '1,2,3,4,5' ? 'segunda a sexta' : d.join() === '1,2,3,4,5,6' ? 'segunda a sábado' : d.map((x) => NOME_DIA[x]).join(', ');
  return `${dias}, das ${h.inicio ?? 9}h às ${h.fim ?? 18}h`;
}
const SAUDACAO_SO = /^(oi+e*|ola|olá|oie+|bom dia|boa tarde|boa noite|hello+u*|hey|e ai|eai|tudo bem\??|td bem\??|menu|inicio|início|opcoes|opções)[!.?\s]*$/i;
// cumprimento/agradecimento/"ok": 1 linha curta, sem menu (o menu só na 1ª mensagem do dia ou quando pedem ajuda)
const PAL_CORTESIA = new Set(('oi oii oiii oie ola hello hey eai ai e bom boa bons dia dias tarde noite tudo bem certo td tb tambem tambm por ai aqui com voce vc vcs voces pessoal gente '
  + 'obrigado obrigada obrigadao obrigadinha obrigadissima obrigados obrigadas brigado brigada brigadao obg obgd obgda vlw valeu valeuu agradeco agradecida agradecido muito muita mt mto mtt muitissimo '
  + 'show perfeito perfeita otimo otima beleza blz ok okay okk oki tranquilo tranquila combinado combinadissimo top amei maravilha maravilhoso isso sim joia legal certinho entendi entendido '
  + 'ta tá bom ah aham uhum que sucesso feliz natal ano novo boas festas pra para voces vcs tambem igualmente studio pulga ju juju isaque equipe meninas querida querido amiga amigo').split(' '));
const sa = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function ehCortesia(t, nome = '') {
  const s0 = sa(t).replace(/[^a-z0-9\s]/g, ' ').trim();
  const P = s0.split(/\s+/).filter(Boolean), n1 = sa(nome).split(/\s+/)[0];
  if (!P.length || P.length > 10 || /\?/.test(String(t)) && /\b(como|quando|qual|quanto|onde|porque|por que|pode|posso|consegue|vai|tem)\b/.test(s0)) return false;
  return P.every((w) => PAL_CORTESIA.has(w) || (n1 && w === n1) || /^(o+i+e*|ha+|kk+|rs+|e+a+i+|ola+|tu+do+|obg+|vl+w+)$/.test(w));
}
const AGRADECE = /\b(obrigad|brigad|obg|vlw|valeu|agrade[cç])/i;
const FESTAS = /\b(natal|ano novo|boas festas)\b/i;
const AJUDA = /^(menu|in[ií]cio|op[cç](õ|o)es|ajuda|me ajuda|preciso de ajuda|socorro|help|ver op[cç](õ|o)es)[!.?\s]*$/i;
async function textoCortesia(t, nome) {
  const nm = nome ? ', ' + nome : '';
  if (FESTAS.test(t)) return txt('cortesia_festas', { nome: nm });
  if (AGRADECE.test(t)) return txt('cortesia_obrigado', { nome: nm });
  if (/\b(oi|ola|bom dia|boa tarde|boa noite|tudo bem|tudo certo|hello|hey|e ai)/i.test(sa(t))) return txt('cortesia_oi', { nome: nm });
  return txt('cortesia_ok', { nome: nm });
}
// pergunta sobre o status de um conteúdo (foi postado? saiu? quando sai?): o bot não vê isso, então não afirma nada
const CONT_OBJ = /\b(v[ií]deos?|feed|reels?|posts?|postagens?|publica[cç](ão|ões|oes|ao)|stor(y|ies)|conte[uú]dos?|carross[eé]is|carrossel|artes?)\b/i;
const CONT_STATUS = /(\b(foi|foram|ser[aá]|vai ser|v[aã]o ser|est[aá]|t[aá]|est[aã]o)\s+(postad|publicad|agendad|no ar)|\b(saiu|sa[ií]ram|subiu|subiram|entrou|entraram)\b|\b(vai|v[aã]o)\s+sair\b|\bquando\s+(vai\s+|v[aã]o\s+)?(sair|sai|saem|postar|posta|postam|publicar|publica|subir|sobe|entra|entrar|ir ao ar|ser postad|ser publicad)|\b(postaram|publicaram)\b|\bn[aã]o\s+(saiu|sa[ií]ram|postaram|publicaram|subiu|apareceu)\b|\bstatus\b|\bcad[eê](?![a-z]))/i;
export const perguntaStatusConteudo = (t) => !!t && CONT_OBJ.test(t) && CONT_STATUS.test(t);
async function textoConteudoStatus(conv) {
  if (await dentroHorario()) return txt('conteudo_status');
  const c = conv && conv.id ? await um('wa_conversas', { id: conv.id }).catch(() => null) : null;
  if (c && avisoRecente(c.estado_fluxo)) return txt('conteudo_status_fora', { volta: '' });
  const rc = await recessoAtivo();
  return txt('conteudo_status_fora', { volta: ' (dia ' + (rc ? rc.volta : (await quandoVolta())) + ')' });
}
// pendência "Dúvida de conteúdo" (sem o SQL do tipo novo, cai como alerta comum de equipe, com o mesmo texto)
async function alertaConteudo(cli, conv, t) {
  const resumo = `${cli ? cli.nome : 'cliente'}: dúvida de conteúdo: "${String(t || 'ver conversa').slice(0, 170)}"`;
  const r = await alerta('duvida_conteudo', { cliente_id: cli ? cli.id : null, conversa_id: conv.id, resumo });
  if (!r) await alerta('handoff', { cliente_id: cli ? cli.id : null, conversa_id: conv.id, resumo: 'Dúvida de conteúdo · ' + resumo });
}
// áudio, figurinha, localização, contato ou tipo que a API não abre: 1 linha + anota para a equipe
const TIPOS_OK = ['text', 'interactive', 'button', 'image', 'video', 'document'];
const TIPOS_IGNORA = ['system', 'reaction', 'ephemeral', 'request_welcome'];
const naoAbre = (e) => !TIPOS_OK.includes(e.tipo) && !TIPOS_IGNORA.includes(e.tipo);
async function respostaNaoAbre(conv, cli, contato, e, estado) {
  semEmail();
  if (estado.naoabre_em && Date.now() - Number(estado.naoabre_em) < 30 * 60000) return null;   // vários seguidos: responde 1 vez
  await salvarEstado(conv, { ...estado, naoabre_em: Date.now() });
  const qual = e.audio ? 'áudio' : e.tipo === 'sticker' ? 'figurinha' : 'esse tipo de mensagem';
  const quem = cli ? cli.nome : (contato && contato.nome) || conv.nome_wa || 'número ' + mascTel(conv.telefone);
  await alerta(e.audio && cli ? 'audio' : 'handoff', { cliente_id: cli ? cli.id : null, conversa_id: conv.id, resumo: `${quem}: mandou ${e.audio ? 'um áudio' : e.tipo === 'sticker' ? 'uma figurinha' : 'uma mensagem que o bot não abre (' + String(e.tipo).slice(0, 20) + ')'}. ver no Atendimento` });
  return diz(conv, await txt('nao_abre', { qual }));
}
const FINANCEIRO = /(financeir|pag|boleto|pix|venc|nota fiscal|\bnf\b|fatura|cobran|valor|mensalidade|atras|juros|multa|comprovante)/i;

// ---------- leitura do estado ----------
async function contatoDoTelefone(tel) {
  for (const v of variantesTel(tel)) { const c = await um('wa_contatos', { telefone: v }); if (c) return c; }
  return null;
}
async function conversaDoTelefone(tel, nome) {
  let c = await um('wa_conversas', { telefone: tel });
  if (!c) c = await ins('wa_conversas', { telefone: tel, nome_wa: nome ? String(nome).slice(0, 80) : null }, true) || await um('wa_conversas', { telefone: tel });
  return c;
}
const salvarEstado = (conv, estado) => upd('wa_conversas', { id: conv.id }, { estado_fluxo: estado, updated_at: agoraIso() });

// ---------- envio com registro na conversa ----------
const op = (conv, origem) => ({ origem, conversa_id: conv.id });
// ---------- UMA resposta por mensagem do cliente ----------
// Num "turno" (uma mensagem recebida), os textos do bot ficam guardados e saem juntos numa mensagem só, no fim.
// Menu/botões levam os textos guardados no corpo (se couber). Código Pix, imagem e modelo saem sozinhos, na ordem.
// Fora de um turno (régua, admin, cron) tudo sai na hora, como antes.
const TURNO = new AsyncLocalStorage();
function puxarBuffer() {
  const tu = TURNO.getStore(); if (!tu || !tu.buf.length) return null;
  const partes = tu.buf.splice(0);
  const origem = partes.some((x) => x.origem === 'ia') ? 'ia' : (partes.find((x) => x.origem !== 'sistema') || partes[0]).origem;
  return { corpo: partes.map((x) => x.t).join('\n\n'), op: { ...partes[partes.length - 1].op, origem } };
}
async function descarregar() {
  const tu = TURNO.getStore(), b = puxarBuffer(); if (!b) return null;
  return waTexto(tu.tel, b.corpo, { ...b.op, inteira: true });
}
function corpoComBuffer(corpo) {
  const tu = TURNO.getStore(); if (!tu || !tu.buf.length) return corpo;
  const antes = tu.buf.map((x) => x.t).join('\n\n');
  if ((antes + '\n\n' + corpo).length > 1000) return null;
  tu.buf.splice(0); return antes + '\n\n' + corpo;
}
const texto = async (tel, t, o) => { const r = await descarregar(); if (r) await aguardarEntrega(r); return waTexto(tel, t, o); };
const imagem = async (...a) => { const r = await descarregar(); if (r) await aguardarEntrega(r); return waImagem(...a); };
const template = async (...a) => { await descarregar(); return waTemplate(...a); };
const lista = async (tel, m, o) => { const c = corpoComBuffer(m.corpo); if (c === null) await descarregar(); return waLista(tel, c === null ? m : { ...m, corpo: c }, o); };
const botoes = async (tel, m, o) => { const c = corpoComBuffer(m.corpo); if (c === null) await descarregar(); return waBotoes(tel, c === null ? m : { ...m, corpo: c }, o); };
// sem pedido de e-mail neste turno (financeiro, agradecimento, menu, equipe chamada...)
const semEmail = () => { const tu = TURNO.getStore(); if (tu) tu.semEmail = true; };
async function diz(conv, t, origem = 'menu', { sozinha = false } = {}) {
  const tu = TURNO.getStore();
  if (tu && !sozinha && t && tu.tel === conv.telefone) { tu.buf.push({ t: String(t), origem, op: op(conv, origem) }); return { ok: true, junto: true }; }
  return texto(conv.telefone, t, op(conv, origem));
}
// aviso de horário/recesso: no máximo 1 vez a cada 24 h por conversa
const avisoRecente = (est) => !!(est && est.fora_aviso_em && Date.now() - Number(est.fora_aviso_em) < 24 * H);
async function menuCliente(conv, nome) {
  semEmail();
  const m = await config('textos_menu', MENU_PADRAO);
  return lista(conv.telefone, { corpo: preenche(m.saudacao_cliente || MENU_PADRAO.saudacao_cliente, { nome: nome || '' }).replace(/, !/, '!'), botao: 'ver opções', itens: MENU_CLIENTE }, op(conv, 'menu'));
}
async function menuVisitante(conv) {
  if (conv.menu_dia !== diaBR()) { try { await upd('wa_conversas', { id: conv.id }, { menu_dia: diaBR() }); conv.menu_dia = diaBR(); } catch (err) { /* opcional */ } }
  const m = await config('textos_menu', MENU_PADRAO);
  return lista(conv.telefone, { corpo: m.saudacao_visitante || MENU_PADRAO.saudacao_visitante, botao: 'ver opções', itens: MENU_VISITANTE }, op(conv, 'menu'));
}
async function txt(chave, vars = {}) { const m = await config('textos_menu', MENU_PADRAO); return preenche(m[chave] || MENU_PADRAO[chave], vars); }

// ---------- handoff ----------
// alerta para a equipe (números de Ajustes): alerta_equipe_v2 (campos curtos) quando a Meta aprovar; até lá, o modelo atual
export async function alertaEquipeVars(resumo, nomeCliente, { plano } = {}) {
  const nomePlano = plano ? (plano === 'v1' ? 'V1' : String(NOMES_PLANO[plano] || plano)) : (nomeCliente ? 'não informado' : 'visitante');
  return [String(nomeCliente || 'visitante').slice(0, 60), resumoCurto(resumo, 90), nomePlano.slice(0, 40), await prazoRetorno()];
}
export async function avisarEquipe(resumo, nomeCliente, extra = {}) {
  const nums = await config('numeros_alerta', []);
  const L = Array.isArray(nums) ? nums : [];
  if (!L.length) return;
  const v2 = (await statusModelos())['alerta_equipe_v2'] === 'APPROVED';
  const vars = v2 ? await alertaEquipeVars(resumo, nomeCliente, extra) : [resumoCurto(resumo, 120), String(nomeCliente || 'visitante').slice(0, 80)];
  for (const n of L) {
    const tel = normTel(n && n.telefone);
    if (tel) { try { await template(tel, v2 ? 'alerta_equipe_v2' : 'alerta_equipe', vars, { origem: 'sistema' }); } catch (e) { console.error('alerta wa', e && e.message); } }
  }
  const para = String(process.env.EMAIL_RESUMO || '').trim();
  if (emailValido(para)) {
    await enviarEmail({ para, assunto: 'Atendimento WhatsApp: ' + String(resumo).slice(0, 80).replace(/[\r\n]/g, ' '), html: `<p style="font-family:Arial;font-size:15px">${esc(resumo)}<br>Cliente: ${esc(nomeCliente || 'visitante')}</p><p style="font-family:Arial;font-size:15px"><a href="https://proposta.studiopulga.com.br/admin.html">Abrir o admin</a></p>` }).catch(() => {});
  }
}
export async function handoff(conv, { motivo, cliente, silencioso = false } = {}) {
  semEmail();
  await upd('wa_conversas', { id: conv.id }, { modo: 'humano', humano_desde: agoraIso(), humano_ate: new Date(Date.now() + 24 * H).toISOString(), updated_at: agoraIso() });
  if (!silencioso) {
    await diz(conv, await textoHandoff(conv), 'sistema');
  }
  const resumo = motivo || 'cliente pediu para falar com a equipe';
  await alerta('handoff', { cliente_id: cliente ? cliente.id : null, conversa_id: conv.id, resumo });
  const quem = cliente ? cliente.nome : (conv.nome_wa || 'visitante ' + mascTel(conv.telefone));
  // app de atendimento: pedido de humano sempre notifica (Isaque e Ju)
  await notificar({ titulo: 'Pediu atendimento · ' + String(quem).slice(0, 40), corpo: previaSegura(resumo), url: '/atendimento.html#c=' + conv.id, tag: 'c' + conv.id });
  await avisarEquipe(resumo, quem, { plano: cliente && cliente.plano });
}

// ---------- identificação (CNPJ + código por e-mail) ----------
async function pedirCnpj(conv, estado, motivo) {
  await salvarEstado(conv, { ...estado, passo: 'cnpj', motivo: motivo || null });
  await diz(conv, motivo === 'revalidar' ? 'faz um tempinho que não confirmamos seu número 💌 ' + (await txt('pedir_cnpj')) : await txt('pedir_cnpj'));
}
function bloqueado(conv, contato) {
  const agora = Date.now();
  const a = conv.estado_fluxo && conv.estado_fluxo.bloqueado_ate ? Date.parse(conv.estado_fluxo.bloqueado_ate) : 0;
  const b = contato && contato.bloqueado_ate ? Date.parse(contato.bloqueado_ate) : 0;
  return Math.max(a || 0, b || 0) > agora;
}
async function receberCnpj(conv, estado, t) {
  const cnpj = String(t || '').replace(/\D/g, '');   // CPF ou CNPJ
  if (!docValido(cnpj)) {
    const n = (estado.erros_cnpj || 0) + 1;
    if (n >= 4) { await salvarEstado(conv, { ...estado, passo: null, erros_cnpj: 0 }); await diz(conv, 'tudo bem! se preferir, a equipe confirma com você 💫'); return menuVisitante(conv); }
    await salvarEstado(conv, { ...estado, erros_cnpj: n });
    return diz(conv, await txt('cnpj_invalido'));
  }
  const desde = new Date(Date.now() - 24 * H).toISOString();
  if ((await contar('wa_codigos', { telefone: conv.telefone, 'created_at>=': desde })) >= MAX_CODIGOS_DIA) {
    await salvarEstado(conv, { ...estado, passo: null });
    return diz(conv, await txt('limite_codigos'));
  }
  let cli = await um('wa_clientes', { cnpj, 'status!=': 'encerrado' });
  if (cli && cli.status === 'rascunho') cli = null;   // rascunho (status novo) = ainda não é cliente para o bot
  if (cli && cli.rascunho === true) cli = null;   // criado pelo contrato e ainda não conferido pelo Isaque: não recebe código
  // resposta sempre igual, exista ou não o CNPJ (não confirmamos quem é cliente)
  await salvarEstado(conv, { ...estado, passo: 'codigo', erros_cnpj: 0, tentativas: estado.tentativas || 0, cli_pendente: cli ? cli.id : null });   // fica só no servidor
  if (cli && emailValido(cli.email_responsavel)) {
    const codigo = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await ins('wa_codigos', { telefone: conv.telefone, cliente_id: cli.id, codigo_hash: hashCodigo(codigo, conv.telefone), expira_em: new Date(Date.now() + 10 * 60000).toISOString() });
    const html = `<!DOCTYPE html><html lang="pt-BR"><body style="margin:0;background:#F4EADD;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="520" style="max-width:520px;width:100%;background:#fff;border-radius:14px"><tr><td style="background:#6E2C14;padding:22px;text-align:center;color:#F4EADD;font-weight:900;letter-spacing:.04em;font-size:22px">STUDIO PULGA</td></tr><tr><td style="padding:28px 30px;color:#4a3a33;font-size:16px;line-height:1.6"><p style="margin:0 0 14px">hellouuu! 💫</p><p style="margin:0 0 14px">alguém pediu para vincular o WhatsApp final <strong>${esc(conv.telefone.slice(-4))}</strong> ao atendimento do studio pulga da <strong>${esc(cli.nome)}</strong>. o código é:</p><p style="margin:0 0 18px;text-align:center;font-size:34px;letter-spacing:.3em;font-weight:700;color:#6E2C14">${codigo}</p><p style="margin:0 0 14px">ele vale por 10 minutos. é só mandar no WhatsApp do studio.</p><p style="margin:0;font-size:13px;color:#7d6a5c">não foi você nem alguém da sua equipe? ignore este e-mail e nos avise. nunca pedimos este código por telefone.</p></td></tr></table></td></tr></table></body></html>`;
    const r = await enviarEmail({ para: cli.email_responsavel, assunto: 'Seu código de confirmação — Studio Pulga', html, texto: `Código de confirmação do Studio Pulga: ${codigo} (vale 10 minutos). Não foi você? Ignore este e-mail.`, idempotencia: 'wa-cod-' + conv.telefone + '-' + Date.now() });
    if (!r.ok) console.error('codigo email', mascEmail(cli.email_responsavel), r.codigo);
    await diz(conv, await txt('codigo_enviado_email', { email: mascaraEmail(cli.email_responsavel) }));
    return diz(conv, await txt('oferta_autorizar'));
  }
  await diz(conv, await txt('codigo_enviado', { email: '' }));
  return diz(conv, await txt('oferta_autorizar'));
}
async function receberCodigo(conv, estado, t, contato) {
  if (/^autoriz/i.test(String(t || '').trim())) return pedirAutorizacao(conv, estado);
  const codigo = String(t || '').replace(/\D/g, '');
  if (!/^\d{6}$/.test(codigo)) {
    if (/^(\d{11}|\d{14})$/.test(String(t).replace(/\D/g, ''))) return receberCnpj(conv, { ...estado, passo: 'cnpj' }, t);
    return diz(conv, 'me manda só os 6 números do código que chegou no e-mail 💌 (ou "cancelar" pra voltar)');
  }
  const L = await get('wa_codigos', { telefone: conv.telefone, usado_em: null }, 'created_at desc', 1);
  const c = L && L[0];
  if (!c || Date.parse(c.expira_em) < Date.now()) { await salvarEstado(conv, { ...estado, passo: null }); return diz(conv, await txt('codigo_expirado')); }
  if (c.codigo_hash !== hashCodigo(codigo, conv.telefone)) {
    const n = (estado.tentativas || 0) + 1;
    if (n >= MAX_TENTATIVAS) {
      const ate = new Date(Date.now() + 24 * H).toISOString();
      await salvarEstado(conv, { ...estado, passo: null, tentativas: 0, bloqueado_ate: ate });
      if (contato) await upd('wa_contatos', { id: contato.id }, { bloqueado_ate: ate, tentativas_codigo: 0 });
      await upd('wa_codigos', { id: c.id }, { usado_em: agoraIso() });
      await alerta('bloqueio', { conversa_id: conv.id, cliente_id: c.cliente_id, resumo: `número ${mascTel(conv.telefone)} bloqueado por 24h (3 códigos errados)` });
      await avisarEquipe(`número ${mascTel(conv.telefone)} bloqueado por 24h após 3 códigos errados`, null);
      return diz(conv, await txt('bloqueado'));
    }
    await salvarEstado(conv, { ...estado, tentativas: n });
    return diz(conv, await txt('codigo_errado', { n: MAX_TENTATIVAS - n }));
  }
  await upd('wa_codigos', { id: c.id }, { usado_em: agoraIso() });
  const cli = await um('wa_clientes', { id: c.cliente_id });
  let ct = contato;
  if (ct && ct.cliente_id === c.cliente_id) {
    ct = await upd('wa_contatos', { id: ct.id }, { verificado_em: agoraIso(), tentativas_codigo: 0, bloqueado_ate: null, ativo: true });
  } else if (ct) {
    ct = await upd('wa_contatos', { id: ct.id }, { cliente_id: c.cliente_id, perfil: 'equipe', verificado_em: agoraIso(), tentativas_codigo: 0, bloqueado_ate: null, ativo: true });
    await alerta('novo_numero', { cliente_id: c.cliente_id, conversa_id: conv.id, resumo: `número ${mascTel(conv.telefone)} mudou de cliente e entrou como equipe` });
  } else {
    ct = await ins('wa_contatos', { cliente_id: c.cliente_id, telefone: conv.telefone, nome: conv.nome_wa || null, perfil: 'equipe', verificado_em: agoraIso() });
    await alerta('novo_numero', { cliente_id: c.cliente_id, conversa_id: conv.id, resumo: `novo número ${mascTel(conv.telefone)} vinculado como equipe (promova a responsável no admin, se for o caso)` });
    await avisarEquipe(`novo número ${mascTel(conv.telefone)} vinculado como equipe`, cli && cli.nome);
  }
  await upd('wa_conversas', { id: conv.id }, { cliente_id: c.cliente_id, estado_fluxo: { passo: null }, menu_dia: diaBR(), updated_at: agoraIso() });
  const conv2 = { ...conv, cliente_id: c.cliente_id };
  await diz(conv2, (await txt('codigo_ok', { nome: primeiro(ct && ct.nome) || primeiro(cli && cli.nome_contato) || '' })).replace(', !', '!'));
  await diz(conv2, await txt('boas_vindas_como', { link: COMO_TRABALHAR_URL }));
  return menuCliente(conv2, '');
}

// ---------- ações do menu do cliente ----------
async function financeiro(conv, cli, contato) {
  semEmail();
  if (!contato || contato.perfil !== 'responsavel') return diz(conv, await txt('so_responsavel'));
  if (!asaasConfigurado() || !cli.asaas_customer_id) { await diz(conv, 'vou pedir pra equipe te mandar certinho 💌'); return handoff(conv, { motivo: 'pedido financeiro (Asaas não vinculado a este cliente)', cliente: cli, silencioso: true }); }
  const r = await abertosDoCliente(cli.asaas_customer_id);
  if (!r.ok) { await diz(conv, 'não consegui consultar agora 🥹 vou chamar a equipe'); return handoff(conv, { motivo: 'falha ao consultar o Asaas', cliente: cli, silencioso: true }); }
  if (!r.lista.length) {
    const pagos = await ultimosPagos(cli.asaas_customer_id, 1);
    let nf = null; if (pagos[0]) nf = await notaFiscal(pagos[0].id);
    await diz(conv, 'tudo em dia por aqui! 💫 nenhuma cobrança em aberto.' + (pagos[0] ? `\n\núltimo pagamento: ${brl(pagos[0].valor)} (vencimento ${dataBR(pagos[0].vencimento)}).` : '') + (nf ? `\nnota fiscal: ${nf}` : ''), 'menu');
    return diz(conv, 'precisa de mais alguma coisa? é só escrever ou mandar "menu" 💌');
  }
  const hojeYmd = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const L = r.lista.slice(0, 3);
  const outras = L.length > 1 ? '\n\n📋 *também em aberto:*\n' + L.slice(1).map((p) => `• ${brl(p.valor)} (vencimento ${dataBR(p.vencimento)})`).join('\n') : '';
  const EQUIPE = '_desconto, parcelamento ou mudar o vencimento é com a equipe, é só pedir_ 🫂';
  const env = await pagamentoEmDuas(conv, L[0], { topo: resumoCobranca(L[0], hojeYmd) + outras, fim: jaPagueiAtivo() ? EQUIPE : 'se já pagou, me manda o comprovante por aqui 💌\n\n' + EQUIPE });
  if (!env.n) { await diz(conv, 'não consegui puxar os dados de pagamento agora 🥹 vou chamar a equipe'); return handoff(conv, { motivo: 'dados de pagamento indisponíveis no Asaas', cliente: cli, silencioso: true }); }
  if (jaPagueiAtivo()) return botaoJaPaguei(conv, L[0].id);
  return env;
}
// Pix e boleto em 2 mensagens: 1) só o código Pix (para tocar e copiar); 2) linha digitável + link da fatura + "se já pagou..."
// (a régua de cobrança continua com o envio dela, em _pagdados.js; aqui é só o atendimento)
async function pagamentoEmDuas(conv, p, { topo = '', fim = 'se já pagou, me manda o comprovante por aqui 💌', soPix = false } = {}) {
  const d = await dadosPagamento(p);
  const linha = soPix ? null : d.linha;
  if (!d.pix && !linha && !d.link) return { n: 0 };
  const antes = puxarBuffer();   // o que o bot já ia dizer neste turno vai na 2ª mensagem
  let n = 0, r1 = null;
  if (d.pix) { r1 = await waTexto(conv.telefone, d.pix, op(conv, 'menu')); n++; }
  const P = [];
  if (antes) P.push(antes.corpo);
  if (d.pix) P.push('☝️ esse é o *pix copia e cola*: é só tocar e copiar.');
  if (topo) P.push(topo);
  if (linha) P.push('🧾 *linha digitável do boleto:*\n' + linha);
  if (d.link) P.push('🔗 *fatura completa:*\n' + d.link);
  if (fim) P.push(fim);
  if (r1) await aguardarEntrega(r1);
  await waTexto(conv.telefone, P.join('\n\n'), { ...op(conv, 'menu'), inteira: true }); n++;
  return { n, ok: true };
}
// submenu do Financeiro: 2ª via, Pix, vencimento
async function menuFinanceiro(conv) {
  semEmail();
  return lista(conv.telefone, { corpo: await txt('fin_menu'), botao: 'ver opções', itens: MENU_FINANCEIRO }, op(conv, 'menu'));
}
async function pixFinanceiro(conv, cli, contato) {
  semEmail();
  if (!contato || contato.perfil !== 'responsavel') return diz(conv, await txt('so_responsavel'));
  if (!asaasConfigurado() || !cli.asaas_customer_id) return financeiro(conv, cli, contato);
  const r = await abertosDoCliente(cli.asaas_customer_id);
  if (!r.ok || !r.lista.length) return financeiro(conv, cli, contato);
  const pix = await pixCopiaCola(r.lista[0].id);
  if (!pix) return financeiro(conv, cli, contato);
  const env = await pagamentoEmDuas(conv, r.lista[0], { soPix: true, topo: `💰 *valor:* ${brl(r.lista[0].valor)}\n📅 *vencimento:* ${dataBR(r.lista[0].vencimento)}`, fim: jaPagueiAtivo() ? '' : undefined });
  if (!jaPagueiAtivo()) return env;
  return botaoJaPaguei(conv, r.lista[0].id);
}
// "Pix e boleto" tocado num modelo de cobrança: confere que a cobrança é deste cliente e manda os dados separados
async function dadosDaCobranca(conv, cli, contato, id) {
  semEmail();
  if (!contato || contato.perfil !== 'responsavel') return diz(conv, await txt('so_responsavel'));
  if (!asaasConfigurado() || !cli.asaas_customer_id || !/^[A-Za-z0-9_-]{3,60}$/.test(id)) return financeiro(conv, cli, contato);
  const r = await pagamentoAsaas(id);
  if (!r.ok || !r.p || r.p.cliente !== cli.asaas_customer_id) return financeiro(conv, cli, contato);
  if (!['PENDING', 'OVERDUE'].includes(r.p.status)) return diz(conv, '✅ *tudo certo!*\n\nessa cobrança já consta como paga por aqui 💫');
  const env = await pagamentoEmDuas(conv, r.p, { topo: `💰 *valor:* ${brl(r.p.valor)}\n📅 *vencimento:* ${dataBR(r.p.vencimento)}`, fim: jaPagueiAtivo() ? '' : undefined });
  if (!env.n) return financeiro(conv, cli, contato);
  if (jaPagueiAtivo()) return botaoJaPaguei(conv, r.p.id);
  return env;
}
// ---------- "já paguei" (flag JA_PAGUEI_ATIVO, padrão desligada). Asaas SÓ LEITURA: quem decide se está pago é o Asaas.
// A régua só olha cobranças em aberto no Asaas (PENDING/OVERDUE): quando o Asaas dá baixa, ela para sozinha.
// Comprovante NÃO para a régua: só avisa a equipe.
export const jaPagueiAtivo = () => /^(1|true|sim|on|ligad[oa])$/i.test(String(process.env.JA_PAGUEI_ATIVO || '').trim());
export const JA_PAGUEI = /(\bj[aá]\s+(paguei|quitei|transferi)\b|^\s*paguei\b|\bpaguei\s+(o|a|os|as|hoje|agora|ontem|j[aá])\b|\b(fiz|efetuei|realizei|mandei|enviei)\s+(o\s+|a\s+|um\s+|uma\s+)?(pagamento|pix|transfer[eê]ncia|dep[oó]sito)\b|\b(mandei|enviei|segue|t[aá] aqui|anexei)\s+(o\s+)?comprovante\b|\bpagamento\s+(feito|efetuado|realizado)\b|\bpix\s+(feito|enviado|pago|realizado)\b)/i;
const JA_PAGUEI_NAO = /\bn[aã]o\s+(paguei|fiz|efetuei|realizei|consegui|mandei|enviei|quitei)\b/i;
export const pareceJaPaguei = (t) => !!t && JA_PAGUEI.test(t) && !JA_PAGUEI_NAO.test(t) && !/\?\s*$/.test(String(t).trim()) && String(t).length <= 300;
const JANELA_COMPROVANTE = 48 * H;
async function botaoJaPaguei(conv, id, extra = '') {
  const idOk = id && /^[A-Za-z0-9_-]{3,60}$/.test(id);
  return botoes(conv.telefone, { corpo: (await txt('japaguei_botao')) + extra, itens: [{ id: idOk ? 'jpago:' + id : 'f_japaguei', titulo: 'Já paguei' }] }, op(conv, 'menu'));
}
// confere no Asaas (só leitura). Devolve { res: pago | nao_pago | sem_aberto | falha, p, outraAberta }
export async function conferirPagamento(cli, id) {
  if (!asaasConfigurado() || !cli || !cli.asaas_customer_id) return { res: 'falha', motivo: 'Asaas não vinculado a este cliente' };
  if (id && /^[A-Za-z0-9_-]{3,60}$/.test(id)) {
    const r = await pagamentoAsaas(id);
    if (!r.ok) return { res: 'falha', motivo: 'falha ao consultar o Asaas' };
    if (r.p && r.p.cliente === cli.asaas_customer_id) {
      if (estaPago(r.p)) return { res: 'pago', p: r.p };
      if (['PENDING', 'OVERDUE'].includes(r.p.status)) return { res: 'nao_pago', p: r.p };
    }
  }
  const ab = await abertosDoCliente(cli.asaas_customer_id);
  if (!ab.ok) return { res: 'falha', motivo: 'falha ao consultar o Asaas' };
  const desde = new Date(agoraMs() - 3 * 24 * H).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const recente = (await ultimosPagos(cli.asaas_customer_id, 3)).filter((p) => p.pago_em && String(p.pago_em).slice(0, 10) >= desde)[0];
  if (recente) return { res: 'pago', p: recente, outraAberta: ab.lista.length > 0 };
  if (ab.lista.length) return { res: 'nao_pago', p: ab.lista[0] };
  return { res: 'sem_aberto' };
}
async function textoJaPaguei(c) {
  if (c.res === 'pago') return (await txt('japaguei_pago', { valor: brl(c.p.valor), data: dataBR(c.p.pago_em || c.p.vencimento) })) + (c.outraAberta ? '\n\n' + (await txt('japaguei_pago_outra')) : '');
  if (c.res === 'nao_pago') return txt('japaguei_nao_pago');
  if (c.res === 'sem_aberto') return txt('japaguei_sem_aberto');
  return txt('japaguei_falha');
}
// histórico do atendimento: comentário interno na conversa (nunca vai para o cliente; sem link)
async function registrarJaPaguei(conv, texto) {
  try { await ins('wa_mensagens', { conversa_id: conv.id, telefone: conv.telefone, direcao: 'out', origem: 'sistema', tipo: 'nota', conteudo: { texto: String(texto).slice(0, 400) }, interno: true, status: 'interno', simulado: true }); }
  catch (err) { console.error('ja paguei historico', err && err.message); }
}
async function jaPaguei(conv, cli, contato, id, via) {
  semEmail();
  // outro número (equipe do cliente): resposta neutra, sem valor nem cobrança, e a equipe confere
  if (!contato || contato.perfil !== 'responsavel') {
    await diz(conv, await txt('japaguei_outro'));
    await registrarJaPaguei(conv, `💳 "já paguei" (${via}) de um número sem acesso ao financeiro · encaminhado para a equipe`);
    return handoff(conv, { motivo: 'avisou que pagou (número sem acesso ao financeiro): a equipe confere', cliente: cli, silencioso: true });
  }
  const c = await conferirPagamento(cli, id);
  const cob = c.p ? `cobrança ${c.p.id} · ${brl(c.p.valor)}` : 'sem cobrança identificada';
  const RES = { pago: 'pago', nao_pago: 'não pago', sem_aberto: 'sem cobrança em aberto', falha: 'não consegui conferir no Asaas' };
  await registrarJaPaguei(conv, `💳 "já paguei" (${via}) · ${cob} · resultado: ${RES[c.res]}`);
  const est = (await um('wa_conversas', { id: conv.id }).catch(() => null) || conv).estado_fluxo || {};
  if (c.res === 'nao_pago') await salvarEstado(conv, { ...est, ja_paguei: { id: c.p.id, valor: c.p.valor, ate: agoraMs() + JANELA_COMPROVANTE } });
  else if (est.ja_paguei) { const { ja_paguei, ...resto } = est; await salvarEstado(conv, resto); }
  await diz(conv, await textoJaPaguei(c));
  if (c.res === 'sem_aberto') return handoff(conv, { motivo: `${cli.nome}: avisou que pagou, mas não há cobrança em aberto no Asaas. conferir`, cliente: cli, silencioso: true });
  if (c.res === 'falha') return handoff(conv, { motivo: `${cli.nome}: avisou que pagou e não consegui conferir no Asaas (${c.motivo}). conferir`, cliente: cli, silencioso: true });
  return null;
}
// comprovante (imagem ou PDF) até 48 h depois do "ainda não identifiquei": avisa a equipe. A régua continua.
// Também vale arquivo com legenda "segue o comprovante", "paguei" etc. sem o "já paguei" antes (aí confere primeiro).
async function comprovanteJaPaguei(conv, cli, contato, estado) {
  let jp = estado.ja_paguei && estado.ja_paguei.ate > agoraMs() ? estado.ja_paguei : null;
  if (!jp) {
    const c = await conferirPagamento(cli, null);
    if (c.res === 'pago') {
      await registrarJaPaguei(conv, `💳 comprovante enviado · cobrança ${c.p.id} · ${brl(c.p.valor)} · resultado: pago`);
      return diz(conv, await textoJaPaguei(c));
    }
    jp = { id: c.p ? c.p.id : null, valor: c.p ? c.p.valor : null, ate: agoraMs() + JANELA_COMPROVANTE };
  }
  if (jp.comprovante_em && agoraMs() - jp.comprovante_em < 10 * 60000) return null;   // vários arquivos seguidos: um aviso só
  await salvarEstado(conv, { ...estado, ja_paguei: { ...jp, comprovante_em: agoraMs() } });
  const cob = jp.id ? `cobrança ${jp.id} · ${brl(jp.valor)}` : 'sem cobrança em aberto identificada';
  await registrarJaPaguei(conv, `💳 comprovante enviado · ${cob} · a régua continua até a baixa no Asaas`);
  await diz(conv, await txt('japaguei_comprovante'));
  return handoff(conv, { motivo: `comprovante de pagamento · ${cli.nome} · ${cob}. conferir no Asaas (a régua continua até a baixa)`, cliente: cli, silencioso: true });
}
const comprovanteAtivo = (estado, e) => jaPagueiAtivo() && e && e.info && ['image', 'document'].includes(e.tipo)
  && ((estado && estado.ja_paguei && estado.ja_paguei.ate > agoraMs()) || pareceJaPaguei(e.texto) || /comprovante/i.test(e.texto || ''));
async function notaFiscalMenu(conv, cli, contato) {
  if (!contato || contato.perfil !== 'responsavel') return diz(conv, await txt('so_responsavel'));
  if (!asaasConfigurado() || !cli.asaas_customer_id) { await diz(conv, 'vou pedir pra equipe te mandar a nota certinho 💌'); return handoff(conv, { motivo: 'pediu a nota fiscal (Asaas não vinculado a este cliente)', cliente: cli, silencioso: true }); }
  const pagos = await ultimosPagos(cli.asaas_customer_id, 1);
  const nf = pagos[0] ? await notaFiscal(pagos[0].id) : null;
  if (nf) return diz(conv, `a nota fiscal do último pagamento (${brl(pagos[0].valor)}, vencimento ${dataBR(pagos[0].vencimento)}) tá aqui 💌 ${nf}`);
  return diz(conv, 'a nota fiscal sai depois que o pagamento é confirmado e chega no seu e-mail. ainda não achei a nota do último pagamento por aqui. se precisar, é só pedir que eu chamo a equipe 💌');
}
async function enviarLinkPagamento(conv, cli, contato) {
  if (!contato || contato.perfil !== 'responsavel') return diz(conv, await txt('so_responsavel'));
  return financeiro(conv, cli, contato);
}
// ---------- submenus do menu principal (cada opção entrega o que a descrição promete) ----------
const submenu = async (conv, chaveTxt, itens, botao = 'ver opções') => (itens.length <= 3
  ? botoes(conv.telefone, { corpo: await txt(chaveTxt), itens }, op(conv, 'menu'))
  : lista(conv.telefone, { corpo: await txt(chaveTxt), botao, itens }, op(conv, 'menu')));
const daBase = async (chave, reserva = '') => { const k = await kbPorChave(chave); return k ? k.resposta : reserva; };
const gravacao = (conv) => submenu(conv, 'grav_menu', MENU_GRAVACAO);
async function gravManual(conv, cli) {
  await diz(conv, cli && cli.manual_gravacao_url ? await txt('grav_manual', { link: cli.manual_gravacao_url }) : await txt('grav_sem_manual'));
  if (!(cli && cli.manual_gravacao_url)) await alerta('handoff', { cliente_id: cli ? cli.id : null, conversa_id: conv.id, resumo: 'cliente pediu o manual de gravação (não cadastrado na ficha)' }).catch(() => null);
  return botoes(conv.telefone, { corpo: await txt('grav_camera'), itens: MENU_CAMERA }, op(conv, 'menu'));
}
async function planoInclui(conv, cli) {
  const pl = await planoDoCliente(cli);
  if (!pl.conhecido) return diz(conv, await txt('plano_a_confirmar'));
  let r = null; try { r = await um('planos_regras', { plano: cli.plano }); } catch (e) { r = null; }
  // regra 1: nada de número de revisões nem adicionais (termos de contrato)
  const inc = ((r && r.inclusos) || []).filter((x) => !/^tudo do plano/i.test(x) && !TERMO_PLANO.test(x)), nao = ((r && r.nao_inclusos) || []).filter((x) => !TERMO_PLANO.test(x));
  const anterior = ((r && r.inclusos) || []).find((x) => /^tudo do plano/i.test(x));
  const nomePlano = cli.plano === 'v1' ? 'V1' : String(NOMES_PLANO[cli.plano] || 'seu plano').toLowerCase(), mi = (x) => '• ' + x.charAt(0).toLowerCase() + x.slice(1);
  let msg = await txt('plano_inclui', { plano: nomePlano, plano_titulo: nomePlano, itens: (anterior ? [anterior] : []).concat(inc).map(mi).join('\n') });
  if (nao.length) msg += await txt('plano_nao_inclui', { itens: nao.map(mi).join('\n') });
  return diz(conv, msg);
}
export const TERMO_PLANO = /(revis[aãoõ]|adicional|R\$|\d+\s*%|multa|juros|cl[aá]usula)/i;
async function materialComo(conv) {
  const k = await kbPorChave('enviar_material'); const t = k ? k.resposta : '';
  const i = t.search(/\n[^\n]*(e me conta os 4 dados|\*os 4 dados\*)/i);
  return diz(conv, i > 0 ? t.slice(0, i).trim() : t || 'manda aqui no suporte, sempre como DOCUMENTO (assim não perde qualidade) 💫');
}
// ---------- Dicas de gravação: submenu + texto da base (ou o de reserva) + imagem de /img/suporte/ se existir ----------
async function dicasMenu(conv) {
  const k = await kbPorChave('dicas_gravacao');
  return lista(conv.telefone, { corpo: k ? k.resposta : DICAS_PADRAO.dicas_gravacao, botao: 'ver dicas', itens: DICAS_MENU.map((d) => ({ id: d.id, titulo: d.titulo, descricao: d.descricao })) }, op(conv, 'menu'));
}
const IMG_BASE = new URL(COMO_TRABALHAR_URL).origin + '/img/suporte/';
const IMG_CACHE = {};
export async function imagemExiste(arq) {
  const c = IMG_CACHE[arq]; if (c && Date.now() - c.t < 10 * 60000) return c.ok;
  let ok = false;
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 3000);
  try { const r = await fetch(IMG_BASE + arq, { method: 'HEAD', signal: ctrl.signal }); ok = r.ok && /^image\//.test(r.headers.get('content-type') || ''); } catch (e) { ok = false; } finally { clearTimeout(t); }
  IMG_CACHE[arq] = { t: Date.now(), ok }; return ok;
}
// passo a passo da câmera com prints. Devolve null se faltar imagem (aí vai o texto da base)
// só manda a próxima depois que a anterior foi entregue (status do webhook) ou, no mínimo, 1,5 s depois
const PAUSA_MIN = 1500, PAUSA_MAX = 6000;
async function aguardarEntrega(r) {
  if (!r || !r.id) return;   // simulação: nada a esperar
  const t0 = Date.now();
  while (Date.now() - t0 < PAUSA_MAX) {
    await new Promise((ok) => setTimeout(ok, 500));
    const m = await um('wa_mensagens', { wa_message_id: r.id }).catch(() => null);
    if (m && ['delivered', 'read', 'failed'].includes(m.status) && Date.now() - t0 >= PAUSA_MIN) return;
  }
}
async function passosCamera(conv, qual) {
  const p = PASSOS_CAMERA[qual];
  if (!p) return null;
  for (const s of p.passos) if (!(await imagemExiste(s.img))) return null;
  await aguardarEntrega(await diz(conv, p.abre));
  for (const s of p.passos) { const r = await imagem(conv.telefone, IMG_BASE + s.img, s.legenda, op(conv, 'menu')); if (!r || !r.ok) return null; await aguardarEntrega(r); }
  if (p.opcionais && p.opcionais.length) return botoes(conv.telefone, { corpo: p.fim, itens: [{ id: 'o_' + qual, titulo: 'ver opcionais' }, { id: 'o_fim', titulo: 'tudo certo' }] }, op(conv, 'menu'));
  await diz(conv, p.fim);
  return diz(conv, await txt('dica_mais'));
}
async function opcionaisCamera(conv, qual) {
  const p = PASSOS_CAMERA[qual];
  if (p && p.opcionais) {
    for (const s of p.opcionais) {
      const r = (await imagemExiste(s.img)) ? await imagem(conv.telefone, IMG_BASE + s.img, s.legenda, op(conv, 'menu')) : null;
      if (!r || !r.ok) await diz(conv, s.legenda); else await aguardarEntrega(r);
    }
  }
  return diz(conv, await txt('dica_mais'));
}
async function dica(conv, d) {
  if (d.passos) { const r = await passosCamera(conv, d.passos); if (r) return r; }
  const k = await kbPorChave(d.chave), corpo = k ? k.resposta : DICAS_PADRAO[d.chave] || '';
  if (d.img && (await imagemExiste(d.img))) {
    const r = await imagem(conv.telefone, IMG_BASE + d.img, corpo, op(conv, 'menu'));
    if (r && r.ok) return r;
  }
  return diz(conv, corpo);
}

// respostas do menu vêm da base (kb_respostas); sem a base, cai no texto antigo
async function material(conv, cli) {
  const k = await kbPorChave('enviar_material'); if (k) return diz(conv, k.resposta);
  if (cli && cli.drive_url) return diz(conv, 'manda tudo pela sua pasta do drive, assim não perde qualidade 💫 ' + cli.drive_url + '\n\nse quiser, me conta aqui o que mandou que eu aviso a equipe!');
  return diz(conv, await txt('midia_sem_drive'));
}
async function recesso(conv) {
  const a = await kbPorChave('recesso'), b = await kbPorChave('feriados');
  if (!a && !b) return diz(conv, await txt('handoff_fora', { quando: await quandoVolta() }));
  if (a) await diz(conv, a.resposta);
  if (b) await diz(conv, b.resposta);
  return null;
}
const comoTrabalhamos = (conv) => diz(conv, 'aqui tá tudo sobre como a gente trabalha: diária, prazos, revisões, aprovação, envio de material e recesso 💫 ' + COMO_TRABALHAR_URL);
// fora do horário: "URGENTE" vira alerta para a equipe (push + WhatsApp/e-mail de alerta)
async function urgencia(conv, cli, t) {
  const quem = cli ? cli.nome : (conv.nome_wa || 'visitante ' + mascTel(conv.telefone));
  await alerta('urgencia', { cliente_id: cli ? cli.id : null, conversa_id: conv.id, resumo: `URGENTE fora do horário (${quem}): "${String(t).slice(0, 140)}"` });
  await notificar({ titulo: 'URGENTE · ' + String(quem).slice(0, 40), corpo: previaSegura(t), url: '/atendimento.html#c=' + conv.id, tag: 'u' + conv.id });
  await avisarEquipe('URGENTE fora do horário: ' + String(t).slice(0, 120), quem);
  return diz(conv, await txt('urgencia_ok'), 'sistema');
}

// ---------- equipe do cliente: o que só o responsável trata, e-mail mascarado, autorização pelo responsável ----------
const RESTRITO_EQUIPE = /(contrato|cancel|rescis|renova|multa|fidelidade|\bcnpj\b|\bcpf\b|e-?mail do respons|telefone do respons|whats(app)? do respons|n[uú]mero do respons|dados d[oa] (empresa|respons)|quem [eé] o respons)/i;
export const restritoEquipe = (t) => FINANCEIRO.test(String(t || '')) || RESTRITO_EQUIPE.test(String(t || ''));
// b****@d****.com.br
export function mascaraEmail(e) {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(String(e || '').trim()); if (!m) return '';
  const dom = m[2], i = dom.indexOf('.');
  return m[1][0] + '****@' + dom[0] + '****' + (i > 0 ? dom.slice(i) : '');
}
const SIM_AUT = /^(sim|s|pode|pode sim|sim pode|autorizo|autorizado|libera|liberar|ok)[.!👍 ]*$/i, NAO_AUT = /^(n[aã]o|n|n[aã]o autorizo|recuso|n[aã]o pode)[.! ]*$/i;
const MAX_AUT_DIA = 3;
async function pedirAutorizacao(conv, estado) {
  const desde = new Date(Date.now() - 24 * H).toISOString();
  if ((await contar('wa_autorizacoes', { telefone: conv.telefone, 'created_at>=': desde }).catch(() => 0)) >= MAX_AUT_DIA) return diz(conv, await txt('autorizacao_limite'));
  await salvarEstado(conv, { ...estado, passo: 'aguardando_autorizacao' });
  const cli = estado.cli_pendente ? await um('wa_clientes', { id: estado.cli_pendente }) : null;
  if (cli && !['encerrado', 'rascunho'].includes(cli.status) && cli.rascunho !== true) {
    const resp = ((await get('wa_contatos', { cliente_id: cli.id, perfil: 'responsavel', ativo: true, 'verificado_em!=': null }, 'verificado_em desc', 3)) || []).filter((x) => x.telefone !== conv.telefone)[0];
    const aberto = ((await get('wa_autorizacoes', { telefone: conv.telefone, cliente_id: cli.id, status: 'pendente', 'expira_em>': agoraIso() }, 'created_at desc', 1).catch(() => null)) || [])[0];
    if (aberto) return diz(conv, await txt('autorizacao_pedida'));
    let row = null;
    try { row = await ins('wa_autorizacoes', { cliente_id: cli.id, telefone: conv.telefone, nome_wa: conv.nome_wa ? String(conv.nome_wa).slice(0, 80) : null, conversa_id: conv.id, responsavel_tel: resp ? resp.telefone : null }); } catch (err) { console.error('autorizacao', err && err.message); }
    const final = conv.telefone.slice(-4), quem = conv.nome_wa ? String(conv.nome_wa).slice(0, 40) : 'sem nome no WhatsApp';
    let enviado = false;
    if (resp && row) {
      const cv = await um('wa_conversas', { telefone: resp.telefone });
      const janela = cv && cv.ultima_msg_cliente_em && Date.parse(cv.ultima_msg_cliente_em) > Date.now() - 24 * H;
      const r = janela
        ? await texto(resp.telefone, await txt('autorizacao_pedido_resp', { nome: primeiro(resp.nome) ? ', ' + primeiro(resp.nome) : '', final, quem, empresa: cli.nome }), { origem: 'sistema', conversa_id: cv.id })
        : await template(resp.telefone, 'autorizar_equipe', [primeiro(resp.nome) || 'tudo bem', final, quem, cli.nome], { origem: 'sistema', conversa_id: cv ? cv.id : null });
      enviado = !!(r && r.ok);
    }
    if (!enviado) await alerta('autorizacao', { cliente_id: cli.id, conversa_id: conv.id, resumo: `o número ${mascTel(conv.telefone)} (${quem}) pediu para entrar como equipe da ${cli.nome}` + (resp ? ', mas não consegui avisar o responsável pelo WhatsApp' : ', mas o cliente não tem responsável verificado') + '. Libere em Clientes › ficha › Equipe do cliente, se for o caso.' });
  }
  return diz(conv, await txt('autorizacao_pedida'));   // resposta igual, exista ou não o CNPJ
}
async function respostaAutorizacao(conv, cli, contato, t) {
  const L = (await get('wa_autorizacoes', { cliente_id: cli.id, status: 'pendente', 'expira_em>': agoraIso() }, 'created_at desc', 5).catch(() => null)) || [];
  const a = L[0]; if (!a) return undefined;
  const sim = SIM_AUT.test(t), final = a.telefone.slice(-4);
  await upd('wa_autorizacoes', { id: a.id }, { status: sim ? 'aprovada' : 'recusada', respondido_em: agoraIso(), responsavel_tel: contato.telefone });
  const convPed = a.conversa_id ? await um('wa_conversas', { id: a.conversa_id }) : await um('wa_conversas', { telefone: a.telefone });
  if (sim) {
    const ja = await um('wa_contatos', { telefone: a.telefone });
    const dados = { cliente_id: cli.id, perfil: 'equipe', verificado_em: agoraIso(), tentativas_codigo: 0, bloqueado_ate: null, ativo: true };
    if (ja) await upd('wa_contatos', { id: ja.id }, ja.cliente_id === cli.id && ja.perfil === 'responsavel' ? { ...dados, perfil: 'responsavel' } : dados);
    else await ins('wa_contatos', { ...dados, telefone: a.telefone, nome: a.nome_wa || null });
    if (convPed) {
      await upd('wa_conversas', { id: convPed.id }, { cliente_id: cli.id, estado_fluxo: { passo: null }, menu_dia: diaBR(), updated_at: agoraIso() });
      await texto(a.telefone, await txt('autorizacao_ok', { empresa: cli.nome }), op(convPed, 'sistema'));
      await menuCliente({ ...convPed, cliente_id: cli.id }, primeiro(a.nome_wa) || '');
    }
    await alerta('novo_numero', { cliente_id: cli.id, conversa_id: convPed ? convPed.id : null, resumo: `o responsável autorizou o número ${mascTel(a.telefone)} como equipe` });
    return diz(conv, await txt('autorizacao_resp_ok', { final }));
  }
  if (convPed) { await upd('wa_conversas', { id: convPed.id }, { estado_fluxo: { passo: null } }); await texto(a.telefone, await txt('autorizacao_recusada'), op(convPed, 'sistema')); }
  return diz(conv, await txt('autorizacao_resp_nao', { final }));
}

// ---------- material enviado (os 4 dados vão para o CONTEXTO.txt da pasta do dia) ----------
const listaFalta = (F) => { const L = F.map((k) => DR.NOMES_DADOS[k]); return L.length <= 1 ? L.join('') : L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1]; };
async function respostaMaterial(conv, cli, e, estado) {
  const agora = Date.now(), dia = DR.diaBR();
  const lote = estado.lote && estado.lote.ate > agora && estado.lote.dia === dia ? { ...estado.lote } : { dia, textos: [], rodadas: 0, respondeu: 0 };
  if (e.texto) lote.textos = (lote.textos || []).concat(String(e.texto).slice(0, 500)).slice(-12);
  lote.ate = agora + 3 * H;
  const falta = DR.faltando(DR.dadosEncontrados(lote.textos));
  lote.aguardando = falta.length > 0;
  const rajada = lote.respondeu && agora - lote.respondeu < 3 * 60000;   // vários arquivos seguidos: uma resposta só
  if (!rajada) lote.respondeu = agora;
  await upd('wa_conversas', { id: conv.id }, { estado_fluxo: { ...estado, lote }, menu_dia: diaBR(), updated_at: agoraIso() });
  if (rajada) return null;
  const doc = e.tipo === 'document';
  if (!falta.length) return diz(conv, await txt(doc ? 'material_ok' : 'material_ok_comprimido'));
  return diz(conv, await txt(doc ? 'material_falta' : 'material_falta_comprimido', { faltam: listaFalta(falta) }));
}
async function respostaLote(conv, cli, t, estado) {
  const lote = { ...estado.lote, textos: (estado.lote.textos || []).concat(t.slice(0, 500)).slice(-12), rodadas: (estado.lote.rodadas || 0) + 1 };
  try { await DR.anotarContexto(cli, lote.dia, 'cliente: ' + t); } catch (err) { console.error('contexto', err && err.message); }
  const falta = DR.faltando(DR.dadosEncontrados(lote.textos));
  lote.aguardando = falta.length > 0 && lote.rodadas < 2;   // pergunta no máximo 2 vezes
  await salvarEstado(conv, { ...estado, lote });
  if (!falta.length) return diz(conv, await txt('material_anotado'));
  if (!lote.aguardando) return diz(conv, await txt('material_fim'));
  return diz(conv, await txt('material_anotado_falta', { faltam: listaFalta(falta) }));
}

// ---------- regras diretas do cliente (antes da IA; o simulador usa as mesmas) ----------
// aviso de login estranho no instagram: alerta imediato, inclusive no recesso
const LOGIN_SUSPEITO = /(login|acess|entr(ou|aram|ar)|invad|hack|senha|c[oó]digo).{0,40}(instagram|insta\b|conta)|(instagram|insta\b).{0,40}(login|invad|hack|suspeit|estranh|senha|c[oó]digo)/i;
// troca do dia de vencimento: informa 10 ou 20 e passa para a equipe
const VENC_TROCA = /((troc|mud|alter)\w*.{0,30}(dia|data).{0,25}(venciment|pagament|boleto))|((venciment|vence).{0,40}(outro dia|pra o dia|para o dia|dia \d|trocar|mudar|alterar))/i;
// dicas de gravação: com tema claro, responde pela base e só depois oferece a equipe
// configurar a câmera do celular: passo a passo com prints do iPhone (Android citado pelo nome: só o texto da base)
const CEL_ACAO = /(configur|regul|melhor qualidade|qualidade m[aá]xima|mais qualidade|resolu[cç][aã]o|\b4k\b|ajust\w* (d[oa] |o |a |meu |minha )?(celular|c[aâ]mera|iphone|android))/i;
const CEL_OBJ = /(celular|c[aâ]mera|telefone|aparelho|iphone|android|samsung|galaxy|motorola|xiaomi|redmi)/i;
const MARCA_IOS = /\b(iphone|ios|apple)\b/i, MARCA_AND = /\b(android|samsung|galaxy|motorola|moto g|xiaomi|redmi|poco)\b/i;
const DICAS_DIRETAS = ['estabilidade', 'luz_natural', 'audio_microfone', 'limpar_lente', 'camera_iphone', 'camera_android'];
// testes de 12/12: financeiro curto abre o submenu; sábado tem gravação com valor adicional; análise semanal não existe; V1 e roteiro
const FIN_CURTO = /^\s*(o\s+|meu\s+|ver\s+(o\s+)?)?(financeiro|boletos?|pagamentos?|pagar|pix|2a via|2ª via|segunda via)\s*[?!.]*\s*$/i;
const SABADO = /s[aá]bado/i, SABADO_GRAVA = /(grav|capta|di[aá]ria|film|fotograf|sess[aã]o de fotos?)/i;
// REGRA 1: o bot não cita termos de contrato (variam por cliente). Temas de contrato → resposta neutra + equipe + alerta.
const HORA_EXTRA = /(hora|horas)\s+(extra|adicional|a mais|excedente)/i;
const temaContrato = (t) => !!t && (CONTRATO.test(t) || HORA_EXTRA.test(t) || /\b(cancelar|cancelamento|cancela)\b/i.test(t));
const CONTRATO = /(cl[aá]usula|\bmulta|\bjuros|rescis|rescind|aviso pr[eé]vio|reembols|\bdesconto|reposi[cç][aã]o|\brepor\b|garant[ie]|arquivos? brutos?|\bbrutos?\b|encerramento do contrato|fim do contrato|quebra de contrato|meu contrato diz|pelo contrato|no contrato)/i;
// agendar/marcar gravação ou diária: pede 2 ou 3 opções de dia e horário (a equipe confirma)
const AGENDAR = /\b(agend\w*|marcar|marca)\b/i, AGENDAR_OBJ = /(grav|di[aá]ria|capta|filmag)/i, AGENDAR_NAO = /(remarc|desmarc|cancel|reagend)/i;
const ANALISE = /an[aá]lise (semanal|da semana|toda semana)|relat[oó]rio semanal/i;
const V1_ROTEIRO = /(roteiro|script|dirig|dire[cç][aã]o|direcionamento|o que (eu )?(vou |devo |tenho que )?falar|texto do v[ií]deo|quem (escreve|cria) o (conte[uú]do|texto))/i;
export async function regraDireta(t, { perfil, base, plano = null }) {
  if (!t) return null;
  if (LOGIN_SUSPEITO.test(t)) return { tipo: 'login' };
  if (perfil === 'responsavel' && FIN_CURTO.test(t)) return { tipo: 'fin_menu' };
  if (perfil === 'responsavel' && VENC_TROCA.test(t)) return { tipo: 'vencimento' };
  if (ANALISE.test(t)) return { tipo: 'texto', chave: 'analise_semanal' };
  if (SABADO.test(t) && SABADO_GRAVA.test(t)) return { tipo: 'sabado' };
  if (HORA_EXTRA.test(t) || CONTRATO.test(t)) return { tipo: 'contrato', motivo: HORA_EXTRA.test(t) ? 'hora extra / hora adicional' : 'tema de contrato' };
  if (perguntaStatusConteudo(t)) return { tipo: 'conteudo' };
  if (AGENDAR.test(t) && AGENDAR_OBJ.test(t) && !AGENDAR_NAO.test(t)) return { tipo: 'texto', chave: 'grav_agendar' };
  if (plano === 'v1' && V1_ROTEIRO.test(t)) return { tipo: 'texto', chave: 'v1_roteiro' };
  const top = buscarKb(base, t, true)[0];
  // tema da base marcado "sempre passar para a equipe" (cancelamento, prazos, remarcar...): resposta neutra da base + equipe
  if (top && top.r.encaminhar && top.s >= 3) return { tipo: 'contrato', item: top.r, motivo: top.r.tema };
  if (CEL_ACAO.test(t) && CEL_OBJ.test(t)) return { tipo: 'camera', qual: MARCA_AND.test(t) && !MARCA_IOS.test(t) ? 'android' : 'iphone' };
  if (top && DICAS_DIRETAS.includes(top.r.chave) && top.s >= 4) {
    if (top.r.chave === 'camera_iphone') return { tipo: 'camera', qual: 'iphone' };
    if (top.r.chave === 'camera_android') return { tipo: 'camera', qual: 'android' };
    return { tipo: 'dica', item: top.r };
  }
  return null;
}
async function aplicarRegra(conv, cli, contato, t, rg) {
  if (rg.tipo === 'fin_menu') return menuFinanceiro(conv);
  if (rg.tipo === 'conteudo') {   // status de post: não afirma nada; anota para a equipe confirmar
    semEmail();
    await diz(conv, await textoConteudoStatus(conv));
    await alertaConteudo(cli, conv, t);
    return null;
  }
  if (rg.tipo === 'texto') return diz(conv, await txt(rg.chave));
  if (rg.tipo === 'sabado') {
    await diz(conv, await txt('sabado_gravacao'));
    return handoff(conv, { motivo: `gravação no sábado (valor adicional, conforme disponibilidade): "${t.slice(0, 100)}"`, cliente: cli });
  }
  if (rg.tipo === 'contrato') {
    await diz(conv, rg.item ? rg.item.resposta : await txt('contrato_neutro'));
    return handoff(conv, { motivo: `${rg.motivo} (depende do contrato): "${t.slice(0, 70)}"`, cliente: cli, silencioso: true });
  }
  if (rg.tipo === 'login') {
    const k = await kbPorChave('login_instagram');
    await alerta('urgencia', { cliente_id: cli.id, conversa_id: conv.id, resumo: `URGENTE login no instagram (${cli.nome}): "${String(t).slice(0, 140)}"` });
    await notificar({ titulo: 'URGENTE · login no Instagram · ' + String(cli.nome).slice(0, 30), corpo: previaSegura(t), url: '/atendimento.html#c=' + conv.id, tag: 'u' + conv.id });
    if (k) await diz(conv, k.resposta);
    return diz(conv, await txt('login_alerta'));
  }
  if (rg.tipo === 'vencimento') {
    await diz(conv, await txt('vencimento_dias'));
    return handoff(conv, { motivo: `quer trocar o dia de vencimento: "${t.slice(0, 100)}"`, cliente: cli });
  }
  if (rg.tipo === 'camera') {
    if (rg.qual === 'iphone') { const r = await passosCamera(conv, 'iphone'); if (r) return r; }
    const ch = 'camera_' + rg.qual, k = await kbPorChave(ch);
    await diz(conv, k ? k.resposta : DICAS_PADRAO[ch] || '');
    return diz(conv, await txt('dica_mais'));
  }
  await diz(conv, rg.item.resposta);
  return diz(conv, await txt('dica_mais'));
}

// ---------- visitante: pergunta livre (o que o Studio faz) + pedido de contato (alerta "lead") ----------
async function baseVisitante() {
  const L = await kbAtiva(null);
  return L.filter((r) => ['visitante_sobre', 'horario', 'feriados', 'recesso'].includes(r.chave));
}
export async function respostaVisitante(t, historicoConv = []) {
  const base = await baseVisitante(), sobre = base.find((r) => r.chave === 'visitante_sobre');
  if (iaLigada()) {
    const r = await responderIA({ cliente: { perfil: 'visitante' }, plano: null, base: kbParaIA(base), excecoes: null, financeiro: null, dentro_horario: await dentroHorario(), agora: new Date(agoraMs()).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }), avisos: (await avisosAtivos()).map((a) => a.texto), historico: historicoConv, mensagem_atual: t });
    if (r.ok) return { mensagens: r.mensagens.map(limparSaida).filter(Boolean), origem: 'IA', acao: r.acao };
  }
  if (sobre) return { mensagens: [sobre.resposta], origem: 'base', acao: 'nenhuma' };
  return null;
}
async function visitanteLivre(conv, estado, t) {
  const umaHora = new Date(Date.now() - H).toISOString();
  if ((await contar('wa_mensagens', { telefone: conv.telefone, origem: 'ia', 'created_at>=': umaHora })) >= MAX_IA_HORA) return menuVisitante(conv);
  const r = await respostaVisitante(t, await historico(conv));
  if (!r) return menuVisitante(conv);
  for (const m of r.mensagens) await diz(conv, m, r.origem === 'IA' ? 'ia' : 'menu');
  if (r.acao === 'handoff') return handoff(conv, { motivo: 'visitante: "' + t.slice(0, 100) + '"', cliente: null });
  if (estado.lead_ok) return null;   // já deixou o contato: não pede de novo
  await salvarEstado(conv, { ...estado, passo: 'lead', lead_pergunta: t.slice(0, 200) });
  return diz(conv, await txt('lead_pedir'));
}
async function registrarLead(conv, estado, t) {
  const quem = conv.nome_wa ? String(conv.nome_wa).slice(0, 40) : 'sem nome no WhatsApp';
  await alerta('lead', { cliente_id: null, conversa_id: conv.id, resumo: `novo contato (${quem}, final ${conv.telefone.slice(-4)}): "${t.slice(0, 200)}"` + (estado.lead_pergunta ? ` · perguntou: "${estado.lead_pergunta}"` : '') });
  await notificar({ titulo: 'Novo contato · ' + quem, corpo: previaSegura(t), url: '/atendimento.html#c=' + conv.id, tag: 'l' + conv.id });
  await salvarEstado(conv, { ...estado, passo: null, lead_ok: true, lead_pergunta: null });
  const rc = await recessoAtivo();
  return diz(conv, rc ? await txt('lead_ok_recesso', { volta: rc.volta }) : await txt('lead_ok'));
}

// ---------- IA ----------
async function historico(conv) {
  const L = await get('wa_mensagens', { conversa_id: conv.id }, 'created_at desc', 20);
  return (L || []).reverse().map((m) => {
    const c = m.conteudo || {};
    let t = '';
    if (m.direcao === 'in') t = c.texto || (c.midia ? '(enviou um arquivo)' : '');
    else if (m.tipo === 'text') t = typeof c.body === 'string' ? c.body : '';
    else if (m.tipo === 'interactive') t = (c.body && c.body.text) || '';
    else if (m.tipo === 'template') t = '(mensagem automática: ' + (c.name || 'template') + ')';
    return { papel: m.direcao === 'in' ? 'cliente' : 'studio', texto: t };
  }).filter((h) => h.texto);
}
async function usarIA(conv, cli, contato, textoCliente) {
  // limite de respostas da IA por conversa por dia (Ajustes > Base de respostas)
  const cfgIA = await iaConfig(), hoje = diaBR();
  const cv = (await um('wa_conversas', { id: conv.id })) || conv, est = cv.estado_fluxo || {};
  const nDia = est.ia_dia && est.ia_dia.d === hoje ? Number(est.ia_dia.n) || 0 : 0;
  if (nDia >= cfgIA.max_dia) {
    if (!(est.ia_dia && est.ia_dia.alertou)) { await salvarEstado(conv, { ...est, ia_dia: { d: hoje, n: nDia, alertou: true } }); await alerta('limite_ia', { conversa_id: conv.id, cliente_id: cli && cli.id, resumo: `limite de ${cfgIA.max_dia} respostas da IA por dia nesta conversa (${cli ? cli.nome : 'cliente'})` }); }
    await diz(conv, await txt('sem_ia')); return conv.menu_dia === diaBR() ? null : menuCliente(conv, '');
  }
  const umaHora = new Date(Date.now() - H).toISOString();
  if ((await contar('wa_mensagens', { telefone: conv.telefone, origem: 'ia', 'created_at>=': umaHora })) >= MAX_IA_HORA) {
    await alerta('limite_ia', { conversa_id: conv.id, cliente_id: cli && cli.id, resumo: 'limite de mensagens de IA por hora neste número' });
    await diz(conv, await txt('sem_ia')); return conv.menu_dia === diaBR() ? null : menuCliente(conv, '');
  }
  let fin = null;
  if (contato && contato.perfil === 'responsavel' && cli.asaas_customer_id && asaasConfigurado() && FINANCEIRO.test(textoCliente)) {
    const r = await abertosDoCliente(cli.asaas_customer_id);
    fin = r.ok ? { em_aberto: r.lista.map((p) => ({ valor: brl(p.valor), vencimento: dataBR(p.vencimento), em_atraso: p.status === 'OVERDUE' })) } : { erro: 'consulta indisponível agora' };
  }
  const ctx = {
    cliente: { primeiro_nome: primeiro((contato && contato.nome) || cli.nome_contato || ''), empresa: cli.nome, perfil: contato ? contato.perfil : 'equipe', status: cli.status, vencimento_dia: cli.vencimento_dia, tem_manual_gravacao: !!cli.manual_gravacao_url, tem_drive: !!cli.drive_url, tem_onboarding: !!cli.onboarding_url },
    // plano: SEMPRE o do cliente deste número verificado (cli vem do contato), nunca de outro cliente nem do texto da conversa
    plano: await planoDoCliente(cli),
    // base oficial (só as ativas que valem para o plano dele) e exceções combinadas na ficha deste cliente
    // equipe do cliente: a base vai sem os temas que só o responsável trata (financeiro, cancelamento)
    base: kbParaIA((await kbAtiva(cli.plano_status === 'a_confirmar' ? null : cli.plano)).filter((r) => !contato || contato.perfil === 'responsavel' || !['atraso_pagamento', 'cancelamento', 'segunda_via'].includes(r.chave)).filter((r) => r.chave !== 'visitante_sobre')),
    excecoes: excecoesDe(cli),
    financeiro: fin, dentro_horario: await dentroHorario(), agora: new Date(agoraMs()).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }), avisos: (await avisosAtivos()).map((a) => a.texto),
    historico: await historico(conv),
    ja_avisou_horario: avisoRecente(est) || avisoRecente(((await um('wa_conversas', { id: conv.id }).catch(() => null)) || cv).estado_fluxo),
    mensagem_atual: textoCliente,   // a conversa enviada à IA sempre termina com esta mensagem do cliente
  };
  const r = await responderIA(ctx);
  if (r.ok) await salvarEstado(conv, { ...est, ia_dia: { d: hoje, n: nDia + 1 } });
  if (!r.ok) {
    // limite de gasto do mês acabou (Haiku e Sonnet): passa para a equipe
    if (r.motivo === 'limite') { await alerta('limite_ia', { conversa_id: conv.id, cliente_id: cli.id, resumo: 'limite de gasto da IA no mês: conversa passada para a equipe' }); return handoff(conv, { motivo: 'limite de gasto da IA no mês acabou: "' + String(textoCliente || '').slice(0, 80) + '"', cliente: cli, silencioso: false }); }
    if (r.motivo !== 'desligada') await alerta('ia_falhou', { conversa_id: conv.id, cliente_id: cli.id, resumo: 'IA indisponível (' + r.motivo + '): caiu no menu' });
    await diz(conv, await txt('sem_ia')); return conv.menu_dia === diaBR() ? null : menuCliente(conv, '');
  }
  for (const m of r.mensagens) { const limpo = limparSaida(m); if (limpo) await diz(conv, limpo, 'ia'); }   // os balões saem juntos (1 mensagem)
  const jaAvisou = avisoRecente(((await um('wa_conversas', { id: conv.id }).catch(() => null)) || cv).estado_fluxo);
  switch (r.acao) {
    case 'handoff': return handoff(conv, { motivo: r.motivo_handoff || 'a IA passou para a equipe', cliente: cli, silencioso: false });
    case 'orcamento': {   // pedido fora do plano: a IA já explicou que é à parte; o Isaque recebe o alerta para orçar
      await alerta('fora_do_plano', { cliente_id: cli.id, conversa_id: conv.id, resumo: `${cli.nome}: pediu algo fora do plano (${(r.motivo_handoff || 'ver conversa').slice(0, 160)}). orçar à parte` });
      { const rc = await recessoAtivo(); if (rc && !jaAvisou) return diz(conv, await txt('recesso_volta', { volta: rc.volta })); }
      return null;
    }
    case 'confirmar_com_equipe': {   // a regra do plano não está confirmada: a equipe responde
      { const rc = await recessoAtivo(); if (rc && !jaAvisou) await diz(conv, await txt('recesso_volta', { volta: rc.volta })); }
      // pergunta de conteúdo (post, vídeo, feed, stories) não é dúvida de plano
      if (perguntaStatusConteudo(textoCliente) || (CONT_OBJ.test(String(r.motivo_handoff || '') + ' ' + textoCliente) && !/\b(plano|inclu|quantos|quantas|direito)\b/i.test(String(r.motivo_handoff || '') + ' ' + textoCliente))) { await alertaConteudo(cli, conv, textoCliente); return null; }
      await alerta('duvida_plano', { cliente_id: cli.id, conversa_id: conv.id, resumo: `${cli.nome}: dúvida sobre o plano que o bot não pôde responder (${(r.motivo_handoff || 'ver conversa').slice(0, 160)})` });
      return null;
    }
    case 'mostrar_menu': return /\b(menu|op[cç](õ|o)es|ajuda)\b/i.test(textoCliente) ? menuCliente(conv, '') : null;   // menu só quando pedem
    case 'enviar_como_trabalhamos': return comoTrabalhamos(conv);
    case 'enviar_manual_gravacao': return cli.manual_gravacao_url ? diz(conv, cli.manual_gravacao_url) : null;
    case 'enviar_drive': return cli.drive_url ? diz(conv, cli.drive_url) : diz(conv, await txt('midia_sem_drive'));
    case 'enviar_link_pagamento': return enviarLinkPagamento(conv, cli, contato);
    case 'enviar_onboarding': {
      if (!cli.onboarding_url) return null;
      let senha = null; if (cli.onboarding_senha_id) { const s = await um('onboarding_senhas', { id: cli.onboarding_senha_id }); senha = s && s.ativo ? s.senha : null; }
      return diz(conv, 'aqui o seu formulário 💌 ' + cli.onboarding_url + (senha ? `\nsenha: ${senha}` : ''));
    }
    default: return null;
  }
}

// ---------- entrada principal ----------
function extrair(msg) {
  const tipo = msg.type;
  if (tipo === 'text') return { tipo, texto: (msg.text && msg.text.body) || '' };
  if (tipo === 'interactive') {
    const i = msg.interactive || {};
    const r = i.list_reply || i.button_reply || {};
    return { tipo, id: r.id || '', texto: r.title || '' };
  }
  if (tipo === 'button') return { tipo, id: (msg.button && msg.button.payload) || '', texto: (msg.button && msg.button.text) || '' };
  if (['image', 'video', 'document'].includes(tipo)) { const m = msg[tipo] || {}; return { tipo, midia: true, texto: m.caption || '', info: m.id ? { id: m.id, tipo, mime: m.mime_type || null, nome: m.filename || null } : null }; }
  if (tipo === 'sticker') return { tipo, midia: true, texto: '' };
  if (tipo === 'audio') return { tipo, audio: true, texto: '' };
  return { tipo: tipo || 'desconhecido', texto: '' };
}

// envolve o fluxo: a notificação do app sai junto, sem atrasar a resposta ao cliente (o webhook espera as duas)
export async function processarMensagem(msg, nomeWa) {
  const ctx = {};
  return TURNO.run({ buf: [], tel: normTel(msg && msg.from), semEmail: false }, async () => {
    try { return await fluxoMensagem(msg, nomeWa, ctx); }
    finally {
      try { await descarregar(); } catch (err) { console.error('turno', err && err.message); }   // a resposta do turno sai numa mensagem só
      if (ctx.push) await ctx.push.catch(() => {}); if (ctx.drive) await ctx.drive.catch((er) => console.error('drive', er && er.message));
    }
  });
}
async function fluxoMensagem(msg, nomeWa, ctx) {
  if (!msg || !msg.id || !msg.from) return;
  if (!(await primeiraVez('m:' + msg.id, 'meta'))) return;
  const tel = normTel(msg.from);
  if (!tel) return;
  const e = extrair(msg);
  let conv = await conversaDoTelefone(tel, nomeWa);
  if (nomeWa && !conv.nome_wa) { try { conv = (await upd('wa_conversas', { id: conv.id }, { nome_wa: String(nomeWa).slice(0, 80) })) || conv; } catch (err) { /* nome é opcional */ } }
  await ins('wa_mensagens', { conversa_id: conv.id, telefone: tel, direcao: 'in', origem: 'cliente', tipo: e.tipo, conteudo: { texto: e.texto ? String(e.texto).slice(0, 4000) : '', id: e.id || undefined, midia: e.midia || undefined }, wa_message_id: msg.id, status: 'received' }, true);
  await rpc('wa_conversa_toque', { p_id: conv.id, p_cliente: true });
  marcarLida(msg.id).catch(() => {});

  const contato = await contatoDoTelefone(tel);
  // conversa resolvida que volta a receber mensagem reabre (coluna do Studio OS; sem o SQL, ignora)
  if (conv.resolvida_em) { try { await upd('wa_conversas', { id: conv.id }, { resolvida_em: null }); } catch (err) { /* sem SQL */ } }
  ctx.push = pushMensagem({ conv, contato, texto: e.texto || (e.audio ? 'áudio' : e.midia ? 'arquivo' : ''), nomeExibido: (contato && contato.nome) || conv.nome_wa || nomeWa || mascTel(tel), novo: !conv.ultima_msg_em });
  const estado = conv.estado_fluxo || {};
  if (bloqueado(conv, contato)) {
    if (!estado.avisou_bloqueio) { await salvarEstado(conv, { ...estado, avisou_bloqueio: true }); await diz(conv, await txt('bloqueado')); }
    return;
  }
  // prévia da formatação: só o número de teste (TESTE_WHATSAPP), com "#previa" ou "#previa regua"
  if (e.texto && /^#pr[eé]via\b/i.test(String(e.texto).trim()) && ehNumeroTeste(tel)) return previa(conv, /r[eé]gua|cobran/i.test(e.texto) ? 'regua' : 'bot');
  if (estado.avisou_bloqueio) await salvarEstado(conv, { ...estado, avisou_bloqueio: false, bloqueado_ate: null });

  // material (foto, vídeo, documento) de número VERIFICADO vai para o Drive do cliente, mesmo com a equipe atendendo.
  // Número não verificado: não salva nada (o fluxo de visitante pede a verificação por CNPJ).
  // comprovante de pagamento (depois do "já paguei") não vai para a pasta de material
  if (e.info && !comprovanteAtivo(estado, e) && contato && contato.ativo && contato.cliente_id && contato.verificado_em && Date.parse(contato.verificado_em) >= Date.now() - REVALIDAR_DIAS * 24 * H) {
    const cliM = await um('wa_clientes', { id: contato.cliente_id });
    if (cliM && !['encerrado', 'rascunho'].includes(cliM.status) && cliM.rascunho !== true) {
      try {
        const row = await DR.enfileirar({ cli: cliM, conv, msgId: msg.id, media: e.info, legenda: e.texto });
        if (row && row.status === 'pendente') ctx.drive = DR.processar(row, Date.now() + 45000);
        else if (row) await DR.avisoNoApp(cliM, row.dia, conv.id);
      } catch (err) { console.error('fila drive', err && err.message); }   // sem o SQL da fase B: segue sem salvar
    }
  }

  // SIM/NÃO do responsável para um pedido de autorização vale mesmo com a equipe atendendo
  const tAut = String(e.texto || '').trim();
  if (contato && contato.perfil === 'responsavel' && contato.ativo && contato.cliente_id && contato.verificado_em && tAut && (SIM_AUT.test(tAut) || NAO_AUT.test(tAut))) {
    const cliA = await um('wa_clientes', { id: contato.cliente_id });
    if (cliA) { const ra = await respostaAutorizacao(conv, cliA, contato, tAut); if (ra !== undefined) return ra; }
  }

  // equipe atendendo: a IA fica quieta (volta sozinha depois do prazo)
  if (conv.modo === 'humano') {
    if (conv.humano_ate && Date.parse(conv.humano_ate) < Date.now()) {
      conv = (await upd('wa_conversas', { id: conv.id }, { modo: 'ia', humano_ate: null })) || conv;
      await alerta('handoff', { conversa_id: conv.id, cliente_id: conv.cliente_id, resumo: 'conversa voltou para a IA após 24h sem resposta da equipe' });
    } else if (!(await menuLiberado(conv, e))) return;
  }

  const t = String(e.texto || '').trim();
  if (/^(cancelar|sair|voltar)$/i.test(t) && estado.passo) { await salvarEstado(conv, { passo: null }); return contato && contato.cliente_id ? menuCliente(conv, '') : menuVisitante(conv); }
  if (estado.passo === 'cnpj') return receberCnpj(conv, estado, t);
  if (estado.passo === 'codigo') return receberCodigo(conv, estado, t, contato);
  if (estado.passo === 'aguardando_autorizacao' && !(contato && contato.verificado_em && contato.ativo)) {
    if (/^\d{6}$/.test(t.replace(/\D/g, '')) && t.replace(/\D/g, '').length === 6) return receberCodigo(conv, { ...estado, passo: 'codigo' }, t, contato);
    if (/^autoriz/i.test(t)) return pedirAutorizacao(conv, estado);
    if (!e.id) return diz(conv, await txt('autorizacao_aguardando'));
  }

  const verificado = contato && contato.ativo && contato.cliente_id && contato.verificado_em;
  const cli = verificado ? await um('wa_clientes', { id: contato.cliente_id }) : null;
  const cliOk = cli && !['encerrado', 'rascunho'].includes(cli.status) && cli.rascunho !== true ? cli : null;

  // ----- fora do horário ou recesso: avisa uma vez por período quando o atendimento volta; "URGENTE" vira alerta
  if (!(await dentroHorario())) {
    if (/\burgente\b/i.test(t)) return urgencia(conv, cliOk, t);
    const pa = await proximaAbertura();
    if (pa.dia && !avisoRecente(estado) && !TIPOS_IGNORA.includes(e.tipo)) {   // 1 vez a cada 24 h; vai junto da resposta
      estado.fora_aviso = pa.dia; estado.fora_aviso_em = Date.now(); await salvarEstado(conv, estado);
      const av = (await avisosAtivos()).find((a) => a.fechado !== false);
      await diz(conv, av ? await textoRecessoFora(av, pa) : await txt('fora_horario', { quando: pa.texto, horario: await horarioTexto() }), 'sistema');
    }
  }

  if (TIPOS_IGNORA.includes(e.tipo)) return null;   // reação, aviso do sistema: nada a responder
  if (naoAbre(e)) return respostaNaoAbre(conv, cliOk, contato, e, estado);

  // ----- visitante (ou número ainda não confirmado)
  if (!cli || ['encerrado', 'rascunho'].includes(cli.status) || cli.rascunho === true) {
    if (e.id === 'v_planos') {
      const com = normTel(await config('whatsapp_comercial', WHATSAPP_COMERCIAL_PADRAO)) || WHATSAPP_COMERCIAL_PADRAO;
      return diz(conv, await txt('visitante_planos', { site: SITE_STUDIO, comercial: 'https://wa.me/' + com }));
    }
    if (e.id === 'v_cliente' || /\b(sou cliente|ja sou cliente|já sou cliente)\b/i.test(t)) return pedirCnpj(conv, estado);
    if (e.id === 'v_equipe' || pedeHumano(t)) return handoff(conv, { motivo: 'visitante pediu para falar com a equipe' + (t ? ': "' + t.slice(0, 80) + '"' : ''), cliente: null });
    if (jaPagueiAtivo() && !e.id && pareceJaPaguei(t)) { await diz(conv, await txt('japaguei_outro')); return handoff(conv, { motivo: 'número não confirmado avisou que pagou: a equipe confere', cliente: null, silencioso: true }); }
    if (cnpjValido(t)) return receberCnpj(conv, { ...estado, passo: 'cnpj' }, t);
    if (e.audio) return diz(conv, await txt('audio'));
    if (e.midia && e.tipo !== 'sticker') { await diz(conv, await txt('midia_nao_verificado')); return menuVisitante(conv); }
    if (contato && contato.cliente_id && !contato.verificado_em) return pedirCnpj(conv, estado);
    if (estado.passo === 'lead' && t && !e.id && !SAUDACAO_SO.test(t)) return registrarLead(conv, estado, t);
    // pergunta livre (preço, serviço, nicho, "como funciona"): responde o que o Studio faz e pede o contato
    if (t && !e.id && conv.menu_dia === diaBR() && ehCortesia(t) && !AJUDA.test(t)) return diz(conv, await textoCortesia(t, ''));
    if (t && !e.id && !SAUDACAO_SO.test(t) && !ehCortesia(t) && t.replace(/[^a-z0-9]/gi, '').length >= 6) return visitanteLivre(conv, estado, t);
    return menuVisitante(conv);
  }

  // ----- cliente: revalidação a cada 90 dias
  if (Date.parse(contato.verificado_em) < Date.now() - REVALIDAR_DIAS * 24 * H) {
    await upd('wa_contatos', { id: contato.id }, { verificado_em: null });
    return pedirCnpj(conv, estado, 'revalidar');
  }
  // resposta ao pedido de e-mail (salva só em wa_contatos.email; o e-mail dos códigos não muda por aqui)
  if (estado.passo === 'email') {
    const r = await receberEmail(conv, contato, estado, t, e);
    if (r !== undefined) return r;
    estado.passo = null; delete estado.email_erro;
  }
  const resp = await fluxoCliente(conv, cli, contato, estado, e, t, ctx);
  const avisou = await avisoAssinatura(conv, cli, contato, e).catch((err) => { console.error('assinatura', err && err.message); return false; });
  if (!avisou) await talvezPedirEmail(conv, contato, e, cli);
  return resp;
}
// toque no menu (lista/botão) com a conversa "com a equipe" depois de um chamado automático: o bot responde,
// desde que a equipe ainda não tenha falado nessa conversa e ela não tenha sido assumida no admin (sem prazo)
const MENU_IDS = /^((m|f|g|c|p|e|r|d|k|o)_[a-z0-9_]+|(pgdados|jpago):[A-Za-z0-9_-]+)$/;
async function menuLiberado(conv, e) {
  if (!e || !e.id || !MENU_IDS.test(e.id) || !conv.humano_ate) return false;
  const L = (await get('wa_mensagens', { conversa_id: conv.id, direcao: 'out', 'created_at>=': conv.humano_desde || conv.humano_ate }, null, 50)) || [];
  return !L.some((m) => ['equipe_admin', 'equipe_app'].includes(m.origem));
}
// ---------- contrato/aditivo esperando a assinatura do cliente na Clicksign (lembra na próxima conversa do responsável) ----------
async function avisoAssinatura(conv, cli, contato, e) {
  if (!contato || contato.perfil !== 'responsavel' || e.tipo === 'sticker') return false;
  let L; try { L = await get('wa_assinaturas', { cliente_id: cli.id, status: 'pendente' }, 'created_at asc', 5); } catch (er) { return false; }   // sem o SQL
  const a = (L || [])[0]; if (!a) return false;
  if (a.conversa_avisada_em && diasUteisDesde(a.conversa_avisada_em) < 3) return false;   // na conversa: no máximo a cada 3 dias úteis
  const ult = [a.ultimo_lembrete_em, a.conversa_avisada_em].filter(Boolean).sort().pop();
  if (ult && diaBR(Date.parse(ult)) === diaBR()) return false;                                // já lembrou hoje
  const c2 = await um('wa_conversas', { id: conv.id }); if (!c2 || c2.modo === 'humano' || (c2.estado_fluxo || {}).passo) return false;
  await upd('wa_assinaturas', { envelope_id: a.envelope_id }, { conversa_avisada_em: agoraIso(), updated_at: agoraIso() });
  await diz(c2, await txt('assinatura_pendente', { nome: primeiro(contato.nome || cli.nome_contato || '') || 'oi', doc: a.documento || 'contrato' }));
  if (a.signer_id && tokenCs()) { const r = await csNotificarSignatario(a.envelope_id, a.signer_id, null); if (!r.ok) console.error('clicksign notificar', r.erro); }
  return true;
}
// ---------- e-mail do contato: pede UMA vez (de novo só depois de 30 dias) ----------
const EMAIL_NO_TEXTO = /[^\s<>()"',;:]+@[^\s<>()"',;:]+/;
async function receberEmail(conv, contato, estado, t, e) {
  const achado = !e.id && t ? (t.match(EMAIL_NO_TEXTO) || [])[0] : null;
  if (!achado) { const { email_erro, ...resto } = estado; await salvarEstado(conv, { ...resto, passo: null }); return undefined; }   // ignorou: segue a conversa e não insiste
  const em = achado.replace(/[.!?]+$/, '').toLowerCase();
  if (emailValido(em)) {
    try { await upd('wa_contatos', { id: contato.id }, { email: em }); } catch (err) { console.error('email contato', err && err.message); }
    const { email_erro, ...resto } = estado; await salvarEstado(conv, { ...resto, passo: null });
    return diz(conv, await txt('email_ok'));
  }
  if (estado.email_erro) { const { email_erro, ...resto } = estado; await salvarEstado(conv, { ...resto, passo: null }); return diz(conv, await txt('email_desiste')); }   // 2º erro: não insiste
  await salvarEstado(conv, { ...estado, email_erro: true });
  return diz(conv, await txt('email_invalido'));
}
// pede no máximo 1 vez, só em momento neutro: nunca junto de Pix/boleto/financeiro, de um "obrigada", do menu
// ou quando a equipe foi chamada; nunca se o cadastro já tem e-mail
async function talvezPedirEmail(conv, contato, e, cli = null) {
  if (!contato || !('email_pedido_em' in contato) || contato.email) return;   // sem o SQL, nada acontece
  if (contato.email_pedido_em) return;   // já pediu uma vez: não pede de novo
  const tu = TURNO.getStore(); if (tu && tu.semEmail) return;
  if (e.tipo !== 'text' || !e.texto || AGRADECE.test(e.texto) || ehCortesia(e.texto) || FINANCEIRO.test(e.texto)) return;
  if (contato.perfil === 'responsavel' && cli && (cli.email_responsavel || cli.email_financeiro)) return;
  const c2 = await um('wa_conversas', { id: conv.id }); if (!c2 || c2.modo === 'humano') return;
  const est = c2.estado_fluxo || {}; if (est.passo) return;   // outro fluxo em andamento: pede em outra hora
  try { await upd('wa_contatos', { id: contato.id }, { email_pedido_em: agoraIso() }); } catch (err) { return; }
  await salvarEstado(c2, { ...est, passo: 'email' });
  await diz(c2, await txt('email_pedir'));
}
async function fluxoCliente(conv, cli, contato, estado, e, t, ctx) {
  const nome = primeiro(contato.nome || cli.nome_contato || '');
  const hoje = diaBR();
  if (e.tipo === 'sticker') return null;
  if (comprovanteAtivo(estado, e) && contato.perfil === 'responsavel') return comprovanteJaPaguei(conv, cli, contato, estado);
  if (e.info) return respostaMaterial(conv, cli, e, estado);
  if (e.audio) {   // cliente verificado mandou áudio: responde e avisa a equipe (no máximo 1 alerta a cada 30 min por conversa)
    if (!(estado.audio_alerta && Date.now() - estado.audio_alerta < 30 * 60000)) {
      await salvarEstado(conv, { ...estado, audio_alerta: Date.now() });
      await alerta('audio', { cliente_id: cli.id, conversa_id: conv.id, resumo: `${cli.nome}: ${contato.nome || 'cliente'} mandou um áudio pelo suporte. ouça no Atendimento` });
    }
    return diz(conv, await txt('audio'));
  }
  // menu: só na 1ª mensagem do dia (se ela for um cumprimento) ou quando pedem ajuda/menu.
  // pergunta de verdade na 1ª mensagem do dia: responde só a pergunta, sem o menu junto.
  const cortesia = !e.id && !!t && !AJUDA.test(t) && (ehCortesia(t, nome) || SAUDACAO_SO.test(t));
  if (conv.menu_dia !== hoje) {
    await upd('wa_conversas', { id: conv.id }, { menu_dia: hoje }); conv.menu_dia = hoje;
    if (!e.id && (!t || cortesia || AJUDA.test(t))) return menuCliente(conv, nome);
  }
  if (!e.id && AJUDA.test(t)) return menuCliente(conv, nome);
  if (cortesia) { semEmail(); return diz(conv, await textoCortesia(t, nome)); }
  // botão "Pix e boleto" dos modelos de cobrança: manda os dados daquela cobrança em mensagens separadas
  if (/^pgdados:/.test(e.id || '')) return dadosDaCobranca(conv, cli, contato, e.id.slice(8));
  // "já paguei": botão depois do Pix/boleto ou texto livre (só com JA_PAGUEI_ATIVO ligada)
  if (jaPagueiAtivo()) {
    if (/^jpago:/.test(e.id || '')) return jaPaguei(conv, cli, contato, e.id.slice(6), 'botão');
    if (e.id === 'f_japaguei') return jaPaguei(conv, cli, contato, null, 'botão');
    if (!e.id && pareceJaPaguei(t)) return jaPaguei(conv, cli, contato, null, 'texto');
  }

  switch (e.id) {
    case 'm_plano': return submenu(conv, 'plano_menu', MENU_PLANO);
    case 'p_inclui': return planoInclui(conv, cli);
    case 'p_entregas': return diz(conv, await txt('entregas_info'));
    case 'p_duvida': return diz(conv, await txt('plano_duvida'));
    case 'f_nf': return notaFiscalMenu(conv, cli, contato);
    case 'g_agendar': return diz(conv, await txt('grav_agendar'));
    case 'g_remarcar': return diz(conv, await txt('grav_remarcar_pedido'));
    case 'g_dicas': return dicasMenu(conv);
    case 'g_manual': return gravManual(conv, cli);
    case 'k_android': await diz(conv, await daBase('camera_android', DICAS_PADRAO.camera_android || '')); return diz(conv, await txt('dica_mais'));
    case 'c_diaria': return diz(conv, await daBase('diaria'));
    case 'c_prazos': return diz(conv, await txt('entregas_info'));   // item saiu do menu (prazo de entrega depende do contrato)
    case 'c_revisoes': return diz(conv, await daBase('revisoes'));
    case 'c_aprovacao': return diz(conv, await daBase('aprovacao'));
    case 'c_pagina': return diz(conv, await txt('como_pagina', { link: COMO_TRABALHAR_URL }));
    case 'e_como': return materialComo(conv);
    case 'e_dados': return diz(conv, await txt('mat_dados'));
    case 'r_recesso': return diz(conv, await daBase('recesso', await txt('handoff_fora', { quando: await quandoVolta() })));
    case 'r_feriados': return diz(conv, await daBase('feriados'));
    case 'r_horario': return diz(conv, await daBase('horario', 'nosso atendimento é ' + (await horarioTexto()) + ' 🫂'));
    case 'm_fin': return contato.perfil === 'responsavel' ? menuFinanceiro(conv) : diz(conv, await txt('so_responsavel'));
    case 'f_2via': return financeiro(conv, cli, contato);
    case 'f_pix': return pixFinanceiro(conv, cli, contato);
    case 'f_venc':
      if (contato.perfil !== 'responsavel') return diz(conv, await txt('so_responsavel'));
      await diz(conv, await txt('vencimento_dias'));
      return handoff(conv, { motivo: 'quer trocar o dia de vencimento (menu Financeiro)', cliente: cli });
    case 'm_grav': return gravacao(conv);
    case 'm_mat': return submenu(conv, 'mat_menu', MENU_MATERIAL);
    case 'm_dicas': return dicasMenu(conv);   // menu antigo (o item saiu do menu principal; as dicas ficam em Gravação › Dicas)
    case 'm_rec': return submenu(conv, 'rec_menu', MENU_RECESSO);
    case 'm_como': return submenu(conv, 'como_menu', MENU_COMO, 'ver assuntos');
    case 'm_equipe': return handoff(conv, { motivo: 'cliente pediu para falar com a equipe (menu)', cliente: cli });
    case 'o_fim': return diz(conv, await txt('dica_mais'));
    default:
      if (/^o_/.test(e.id || '') && PASSOS_CAMERA[e.id.slice(2)]) return opcionaisCamera(conv, e.id.slice(2));
      if (/^d_/.test(e.id || '')) { const d = DICAS_MENU.find((x) => x.id === e.id); if (d) return dica(conv, d); } break;
  }
  // equipe do cliente: financeiro, contrato, cancelamento e dados do responsável só com o responsável
  if (contato.perfil !== 'responsavel' && restritoEquipe(t) && !/falar com a equipe|chama(r)? (a|alguém da) equipe/i.test(t)) return diz(conv, await txt('so_responsavel_equipe'));
  // regra 1: cancelamento, rescisão, desconto e outros termos de contrato → resposta neutra + equipe (antes do "falar com alguém")
  if (temaContrato(t)) { semEmail(); await diz(conv, await txt('contrato_neutro')); return handoff(conv, { motivo: 'assunto de contrato: "' + t.slice(0, 80) + '"', cliente: cli, silencioso: true }); }
  if (pedeHumano(t)) return handoff(conv, { motivo: 'pedido do cliente: "' + t.slice(0, 100) + '"', cliente: cli });
  if (t && !e.id && estado.lote && estado.lote.aguardando && estado.lote.ate > Date.now() && !/\?\s*$/.test(t) && !FINANCEIRO.test(t)) return respostaLote(conv, cli, t, estado);
  if (!t) return menuCliente(conv, nome);
  {
    const baseCli = (await kbAtiva(cli.plano_status === 'a_confirmar' ? null : cli.plano)).filter((r) => r.chave !== 'visitante_sobre');
    const rg = await regraDireta(t, { perfil: contato.perfil, base: baseCli, plano: cli.plano_status === 'a_confirmar' ? null : cli.plano });
    if (rg) return aplicarRegra(conv, cli, contato, t, rg);
  }
  if (!iaLigada()) {
    // sem IA: pedido claro de pagamento do responsável vai direto para o Financeiro; o resto, menu
    if (contato.perfil === 'responsavel' && /(boleto|pix|2a via|segunda via|pagar|pagamento|fatura|nota fiscal|\bnf\b)/i.test(t)) return financeiro(conv, cli, contato);
    await diz(conv, await txt('sem_ia')); return conv.menu_dia === hoje ? null : menuCliente(conv, nome);
  }
  return usarIA(conv, cli, contato, t);
}

// eco do app WhatsApp Business (a equipe respondeu pelo celular): pausa a IA nesta conversa
export async function processarEco(eco) {
  if (!eco || !eco.id || !eco.to) return;
  if (!(await primeiraVez('e:' + eco.id, 'meta'))) return;
  const tel = normTel(eco.to); if (!tel) return;
  const conv = await conversaDoTelefone(tel, null);
  const ja = await um('wa_mensagens', { wa_message_id: eco.id });
  if (!ja) await ins('wa_mensagens', { conversa_id: conv.id, telefone: tel, direcao: 'out', origem: 'equipe_app', tipo: eco.type || 'text', conteudo: { body: (eco.text && eco.text.body) || '' }, wa_message_id: eco.id, status: 'sent' }, true);
  const horas = Number(await config('ia_pausa_quando_equipe_responde_horas', 12)) || 12;
  const assumida = conv.modo === 'humano' && !conv.humano_ate;   // assumida no admin: continua sem prazo até "Resolver"
  await upd('wa_conversas', { id: conv.id }, { modo: 'humano', humano_desde: assumida ? conv.humano_desde || agoraIso() : agoraIso(), humano_ate: assumida ? null : new Date(Date.now() + horas * H).toISOString(), nao_lidas: 0, ultima_msg_em: agoraIso() });
}

// ---------- Ajustes › Testar o bot: SIMULAÇÃO (nada é enviado nem gravado na conversa) ----------
// simulação do "já paguei" (nada é enviado nem gravado). Sem cenário e com cliente real: consulta o Asaas (só leitura).
const EX_COB = { id: 'pay_exemplo', valor: 2990, vencimento: '2027-01-10' };
async function simJaPaguei(t, cenario, { perfil, cliente }) {
  const flag = jaPagueiAtivo() ? '' : ' · JA_PAGUEI_ATIVO desligada: no WhatsApp o bot ainda responde como antes';
  const hoje = new Date(agoraMs()).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const out = (resposta, detalhe) => ({ resposta, origem: 'menu', detalhe: 'já paguei: ' + detalhe + flag });
  if (cenario === 'desconhecido' || perfil !== 'responsavel') return out(await txt('japaguei_outro'), 'número sem acesso ao financeiro → resposta neutra (sem valor nem cobrança) + equipe com alerta');
  if (cenario === 'comprovante') return out(await txt('japaguei_comprovante'), 'comprovante (imagem/PDF) → alerta para a equipe com cliente, cobrança e valor; a régua CONTINUA até a baixa no Asaas');
  let c;
  if (cenario === 'pago') c = { res: 'pago', p: { ...EX_COB, pago_em: hoje } };
  else if (cenario === 'nao_pago') c = { res: 'nao_pago', p: EX_COB };
  else if (cenario === 'sem_cobranca' || cenario === 'sem_aberto') c = { res: 'sem_aberto' };
  else if (cenario === 'falha_asaas' || cenario === 'falha') c = { res: 'falha', motivo: 'falha ao consultar o Asaas' };
  else {
    const cli = cliente ? await um('wa_clientes', { id: cliente }) : null;
    if (!cli) c = { res: 'nao_pago', p: EX_COB };
    else c = await conferirPagamento(cli, null);   // ficha real: só leitura no Asaas
  }
  const D = {
    pago: 'Asaas: paga/confirmada → confirma com valor e data; a régua para sozinha (só olha cobranças em aberto)',
    nao_pago: 'Asaas: em aberto → "ainda não identifiquei"; a régua CONTINUA; comprovante nas próximas 48 h vai para a equipe',
    sem_aberto: 'Asaas: nenhuma cobrança em aberto → avisa e passa para a equipe conferir',
    falha: 'Asaas não respondeu → não inventa: a equipe confere (alerta)',
  };
  return out(await textoJaPaguei(c), D[c.res] + (cenario ? ' (cenário de teste)' : cliente ? ' (consulta real, só leitura)' : ' (cobrança de exemplo)'));
}

// perfil: visitante | equipe | responsavel. plano: v1/p1/p2/p3 (ou vazio = a confirmar).
// data: simula o relógio (recesso, feriado, fora do horário). cliente: usa a ficha real de um cliente (só leitura).
// Devolve {resposta, origem, detalhe}.
export async function simularBot(pergunta, { perfil = 'responsavel', plano = 'p2', data = null, cliente = null } = {}) {
  const ms = data ? Date.parse(data) : NaN;
  return RELOGIO.run({ ms: Number.isFinite(ms) ? ms : null }, () => simular(pergunta, { perfil, plano, cliente }));
}
async function simular(pergunta, { perfil, plano, cliente }) {
  let t = String(pergunta || '').trim().slice(0, 500);
  if (!t) return { resposta: '', origem: 'menu', detalhe: 'pergunta vazia' };
  // "já paguei": casos prontos da bateria ("[cenário: pago] já paguei"), sem consultar nada nem enviar mensagem
  const mc = /^\[cen[aá]rio:\s*([a-z_ ]+)\]\s*/i.exec(t);
  if (mc) { t = t.slice(mc[0].length); return simJaPaguei(t, mc[1].trim().toLowerCase().replace(/\s+/g, '_'), { perfil, cliente }); }
  // modelos novos da Meta: mostra o texto com variáveis de exemplo (nada é enviado)
  const mm = /^\[modelo:\s*([a-z0-9_]+)\]/i.exec(t);
  if (mm) {
    const m = MODELOS_META.find((x) => x.name === mm[1].toLowerCase());
    if (!m) return { resposta: '', origem: 'erro', detalhe: 'modelo não encontrado: ' + mm[1] };
    let st = ''; try { st = (await statusModelos())[m.name] || 'não criado'; } catch (e) { st = '?'; }
    const corpo = m.texto.replace(/\{\{(\d+)\}\}/g, (_, n) => (m.ex[+n - 1] != null ? m.ex[+n - 1] : ''));
    return { resposta: corpo + (m.pagamento ? '\n\n[botões: Ver fatura · Pix e boleto]' : ''), origem: 'menu', detalhe: 'simulação do modelo ' + m.name + ' com dados de exemplo (nada é enviado) · status na Meta: ' + st + (m.v3de ? ' · a régua só usa depois de aprovado (até lá, o modelo atual)' : m.manual ? ' · só sai pelo Financeiro › Agendar aviso do site' : '') };
  }
  if (jaPagueiAtivo() && pareceJaPaguei(t)) return simJaPaguei(t, null, { perfil, cliente });
  const menuTxt = (L) => L.map((i) => '• ' + i.titulo).join('\n');
  // fora do horário / recesso: o bot manda o aviso uma vez e continua
  let aviso = '';
  if (!(await dentroHorario())) {
    if (/\burgente\b/i.test(t)) return { resposta: await txt('urgencia_ok'), origem: 'menu', detalhe: 'URGENTE fora do horário: alerta + push na hora' };
    const pa = await proximaAbertura(), av = (await avisosAtivos()).find((a) => a.fechado !== false);
    aviso = av ? await textoRecessoFora(av, pa) : await txt('fora_horario', { quando: pa.texto, horario: await horarioTexto() });
  }
  let depois = '';   // lembrete de assinatura pendente (cliente real, responsável)
  const junta = (x) => ({ ...x, resposta: (aviso ? aviso + '\n\n' : '') + x.resposta + (depois ? '\n\n' + depois : ''), detalhe: (aviso ? '(fora do horário/recesso: aviso antes) ' : '') + x.detalhe + (depois ? ' · depois: lembrete de assinatura pendente na Clicksign' : '') });
  const handoffTxt = async (motivo) => junta({ resposta: await textoHandoff(), origem: 'menu', detalhe: 'passa para a equipe' + (motivo ? ': ' + motivo : '') });
  if (perfil === 'visitante') {
    if (pedeHumano(t)) return handoffTxt();
    if (/\b(sou cliente|ja sou cliente|já sou cliente)\b/i.test(t)) return junta({ resposta: await txt('pedir_cnpj'), origem: 'menu', detalhe: 'pede o CPF ou CNPJ' });
    if (docValido(t)) return junta({ resposta: (await txt('codigo_enviado', { email: '' })) + '\n\n' + (await txt('oferta_autorizar')), origem: 'menu', detalhe: 'CPF/CNPJ: código por e-mail (com e-mail mascarado se existir)' });
    if (!SAUDACAO_SO.test(t) && t.replace(/[^a-z0-9]/gi, '').length >= 6) {
      const r = await respostaVisitante(t);
      if (r) return junta({ resposta: r.mensagens.join('\n\n') + '\n\n' + (await txt('lead_pedir')), origem: r.origem, detalhe: (r.origem === 'base' ? 'tema: O que o Studio faz' : 'IA com o tema "visitante_sobre"') + ' · depois pede nome, empresa, cidade e @ (alerta "lead")' });
    }
    const m = await config('textos_menu', MENU_PADRAO);
    return junta({ resposta: (m.saudacao_visitante || MENU_PADRAO.saudacao_visitante) + '\n' + menuTxt(MENU_VISITANTE), origem: 'menu', detalhe: 'saudação: menu do visitante' });
  }
  const contato = { perfil: perfil === 'equipe' ? 'equipe' : 'responsavel', nome: 'Teste' };
  let cli = null;
  if (cliente) { cli = await um('wa_clientes', { id: cliente }); if (cli) contato.nome = cli.nome_contato || cli.nome_responsavel || 'Teste'; }
  if (!cli) cli = { id: null, nome: 'Cliente de teste', nome_contato: 'Teste', status: 'ativo', plano: ['v1', 'p1', 'p2', 'p3'].includes(plano) ? plano : null, plano_status: ['v1', 'p1', 'p2', 'p3'].includes(plano) ? 'confirmado' : 'a_confirmar', vencimento_dia: 10 };
  const ref = cli.id ? ' · cliente: ' + cli.nome : '';
  if (cli.id && contato.perfil === 'responsavel') {
    try { const a = ((await get('wa_assinaturas', { cliente_id: cli.id, status: 'pendente' }, 'created_at asc', 1)) || [])[0]; if (a) depois = await txt('assinatura_pendente', { nome: primeiro(contato.nome) || 'oi', doc: a.documento || 'contrato' }); } catch (er) { /* sem o SQL */ }
  }
  if (SAUDACAO_SO.test(t) || AJUDA.test(t)) { const m = await config('textos_menu', MENU_PADRAO); return junta({ resposta: (m.saudacao_cliente || MENU_PADRAO.saudacao_cliente).replace('{nome}', primeiro(contato.nome)) + '\n' + menuTxt(MENU_CLIENTE), origem: 'menu', detalhe: (AJUDA.test(t) ? 'pediu ajuda/menu: mostra o menu' : 'cumprimento na 1ª mensagem do dia: mostra o menu (depois, 1 linha curta sem menu)') + ref }); }
  if (ehCortesia(t, contato.nome)) return junta({ resposta: await textoCortesia(t, primeiro(contato.nome)), origem: 'menu', detalhe: 'cumprimento/agradecimento: 1 linha curta, sem menu e sem pedir e-mail' + ref });
  if (contato.perfil !== 'responsavel' && restritoEquipe(t) && !/falar com a equipe/i.test(t)) return junta({ resposta: await txt('so_responsavel_equipe'), origem: 'menu', detalhe: 'regra: equipe não trata esse assunto' + ref });
  if (temaContrato(t)) return junta({ resposta: await txt('contrato_neutro'), origem: 'menu', detalhe: 'regra: assunto de contrato → resposta neutra, encaminhar = true, alerta para a equipe' + ref });
  if (pedeHumano(t)) return handoffTxt();
  const base = (await kbAtiva(cli.plano_status === 'a_confirmar' ? null : cli.plano)).filter((r) => r.chave !== 'visitante_sobre').filter((r) => contato.perfil === 'responsavel' || !['atraso_pagamento', 'cancelamento', 'segunda_via'].includes(r.chave));
  const rg = await regraDireta(t, { perfil: contato.perfil, base, plano: cli.plano_status === 'a_confirmar' ? null : cli.plano });
  if (rg && rg.tipo === 'conteudo') return junta({ resposta: await textoConteudoStatus(aviso ? { id: null } : null).then((x) => aviso ? x.replace(/ \(dia [^)]*\)/, '') : x), origem: 'menu', detalhe: 'regra: status de post → não afirma nada, anota para a equipe (pendência "Dúvida de conteúdo")' + ref });
  if (rg && rg.tipo === 'fin_menu') return junta({ resposta: (await txt('fin_menu')) + '\n' + menuTxt(MENU_FINANCEIRO), origem: 'menu', detalhe: 'regra: financeiro → menu do Financeiro (2ª via, Pix, vencimento)' + ref });
  if (rg && rg.tipo === 'texto') return junta({ resposta: await txt(rg.chave), origem: 'menu', detalhe: 'regra: ' + ({ analise_semanal: 'análise semanal não faz parte dos planos (sem orçamento)', v1_roteiro: 'V1 e roteiro: auxílio e direção do videomaker', grav_agendar: 'agendar gravação → pede 2 ou 3 opções de dia e horário' }[rg.chave] || rg.chave) + ref });
  if (rg && rg.tipo === 'sabado') return junta({ resposta: (await txt('sabado_gravacao')) + '\n\n' + (await textoHandoff()), origem: 'menu', detalhe: 'regra: gravação no sábado → valor adicional + passa para a equipe' + ref });
  if (rg && rg.tipo === 'contrato') return junta({ resposta: rg.item ? rg.item.resposta : await txt('contrato_neutro'), origem: 'menu', detalhe: 'regra: assunto de contrato (' + rg.motivo + ') → resposta neutra, encaminhar = true, alerta para a equipe' + ref });
  if (rg && rg.tipo === 'login') { const k = await kbPorChave('login_instagram'); return junta({ resposta: (k ? k.resposta + '\n\n' : '') + (await txt('login_alerta')), origem: 'menu', detalhe: 'regra: login no Instagram → alerta URGENTE + push na hora (também no recesso)' + ref }); }
  if (rg && rg.tipo === 'vencimento') { const h = await textoHandoff(); return junta({ resposta: (await txt('vencimento_dias')) + '\n\n' + h, origem: 'menu', detalhe: 'regra: troca de vencimento (10 ou 20) → passa para a equipe' + ref }); }
  if (rg && rg.tipo === 'camera') {
    const p = PASSOS_CAMERA[rg.qual], ch = 'camera_' + rg.qual;
    let ok = !!p; if (p) for (const s of p.passos) if (!(await imagemExiste(s.img))) { ok = false; break; }
    if (ok) return junta({ resposta: [p.abre, ...p.passos.map((s) => '[imagem ' + s.img + '] ' + s.legenda), p.fim + (p.opcionais ? '\n[botões: ver opcionais · tudo certo]' : '')].join('\n\n'), origem: 'menu', detalhe: 'regra: passo a passo da câmera do ' + (rg.qual === 'iphone' ? 'iPhone' : 'Android') + ' com prints' + ref });
    const k = await kbPorChave(ch);
    return junta({ resposta: (k ? k.resposta : DICAS_PADRAO[ch] || '') + '\n\n' + (await txt('dica_mais')), origem: 'base', detalhe: 'regra: câmera do ' + (rg.qual === 'iphone' ? 'iPhone (sem prints: só texto)' : 'Android (só texto da base)') + ref });
  }
  if (rg && rg.tipo === 'dica') return junta({ resposta: rg.item.resposta + '\n\n' + (await txt('dica_mais')), origem: 'base', detalhe: 'tema: ' + rg.item.tema + ' (dica direta, equipe só depois)' + ref });
  const achados = buscarKb(base, t, true), achou = achados[0] ? achados[0].r : null;
  if (!iaLigada()) {
    if (contato.perfil === 'responsavel' && /(boleto|pix|2a via|segunda via|pagar|pagamento|fatura|nota fiscal|\bnf\b)/i.test(t)) return junta({ resposta: '(abre o Financeiro: boletos e pix em aberto do cliente)', origem: 'menu', detalhe: 'IA desligada: pedido de pagamento vai para o Financeiro' + ref });
    if (achou) return junta({ resposta: achou.resposta, origem: 'base', detalhe: 'tema: ' + achou.tema + ref });
    return junta({ resposta: (await txt('sem_ia')) + '\n' + menuTxt(MENU_CLIENTE), origem: 'menu', detalhe: 'IA desligada e nenhum tema da base bate' + ref });
  }
  const ctx = {
    cliente: { primeiro_nome: primeiro(contato.nome), empresa: cli.nome, perfil: contato.perfil, status: cli.status, vencimento_dia: cli.vencimento_dia, tem_manual_gravacao: !!cli.manual_gravacao_url, tem_drive: !!cli.drive_url, tem_onboarding: !!cli.onboarding_url },
    plano: await planoDoCliente(cli), base: kbParaIA(base), excecoes: cli.id ? excecoesDe(cli) : null,
    financeiro: contato.perfil === 'responsavel' && FINANCEIRO.test(t) ? { em_aberto: [] } : null,
    dentro_horario: await dentroHorario(), agora: new Date(agoraMs()).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }), avisos: (await avisosAtivos()).map((a) => a.texto),
    historico: [], mensagem_atual: t, ja_avisou_horario: !!aviso,
  };
  const r = await responderIA(ctx);
  if (!r.ok && r.motivo === 'limite') return junta({ resposta: await textoHandoff(), origem: 'menu', detalhe: 'limite de gasto da IA no mês acabou: passa para a equipe' + ref });
  if (!r.ok) return junta({ resposta: (await txt('sem_ia')) + '\n' + menuTxt(MENU_CLIENTE), origem: 'menu', detalhe: 'IA indisponível (' + r.motivo + ')' + ref });
  let resp = (r.mensagens || []).map(limparSaida).filter(Boolean).join('\n\n');
  const rc = await recessoAtivo();
  if (r.acao === 'handoff') resp += '\n\n' + (await textoHandoff());
  else if ((r.acao === 'orcamento' || r.acao === 'confirmar_com_equipe') && rc && !aviso) resp += '\n\n' + (await txt('recesso_volta', { volta: rc.volta }));
  const acao = r.acao && r.acao !== 'nenhuma' ? ' · ação: ' + r.acao + (r.motivo_handoff ? ' (' + String(r.motivo_handoff).slice(0, 80) + ')' : '') : '';
  // só cita tema quando ele bate bem com a pergunta
  const ROTA = { aberta: 'pergunta aberta', confianca_baixa: 'o Haiku não teve confiança', aberta_sem_sonnet: 'pergunta aberta, mas o Sonnet está sem limite/desligado', simples: 'pergunta simples' };
  const mod = ' · modelo: ' + (/sonnet/.test(String(r.modelo)) ? 'Sonnet' : 'Haiku') + ' (' + (ROTA[r.rota] || r.rota || '') + ')';
  return junta({ resposta: resp, origem: 'IA', detalhe: (achou ? 'base: ' + achou.tema : 'nenhum tema da base bate') + acao + mod + ref });
}
