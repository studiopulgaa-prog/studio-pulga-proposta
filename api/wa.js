// api/wa.js — rota única do WhatsApp de atendimento (uma função só, por causa do limite de funções do Vercel).
//   /api/whatsapp/webhook  -> ?r=webhook  (Meta: GET verificação, POST mensagens; assinatura X-Hub-Signature-256)
//   /api/asaas/webhook     -> ?r=asaas    (Asaas: header asaas-access-token)
//   /api/cron/regua        -> ?r=regua    (cron diário do Vercel; Authorization: Bearer CRON_SECRET)
//   /api/admin/wa          -> ?r=admin    (painel; exige sessão do admin)
//   /api/clicksign/webhook -> ?r=clicksign (Clicksign: HMAC com CLICKSIGN_WEBHOOK_SECRET; sem o segredo responde 503)
import crypto from 'crypto';
import { corpoCru } from './resend-webhook.js';
import { sessao } from './_seg.js';
import * as OS from './_os.js';
import { get, um, ins, upd, del, contar, agoraIso, config as cfg, salvarConfig, primeiraVez, alerta, mascTel } from './_wadb.js';
import { assinaturaOk, atualizarStatus, texto, template, listarTemplates, criarTemplate, normTel, ativo as waAtivo, configurado as waConfigurado } from './_wa.js';
import { processarMensagem, processarEco, cnpjValido, docValido, handoff, horarioTexto, simularBot } from './_atendimento.js';
import { rodarRegua, eventoAsaas, hojeBR, diasDesde, simularReguaCliente, previaAvisoSite, agendarAvisoSite, cancelarAvisoSite, listarAvisosSite, rodarAvisosSite, rodadaDe, MODELO_SITE } from './_regua.js';
import { rodarAssinaturas } from './_assinaturas.js';
import { clientePorCnpj, abertosEntre, asaasConfigurado, brl, dataBR } from './_asaas.js';
import { iaLigada, usoDoMes, usoPorModelo, MODELO, MODELOS, IA_PADRAO, ROTEADOR_PADRAO, iaConfig, sugerirIA } from './_waia.js';
import * as KB from './_kb.js';
import * as DR from './_drive.js';
import { TEMPLATES, templateParaMeta, MANUAL_IA_PADRAO, MENU_PADRAO, HORARIO_PADRAO, WHATSAPP_COMERCIAL_PADRAO, WHATSAPP_SUPORTE_PADRAO } from './_watextos.js';
import { emailValido } from './_resend.js';
import * as CS from './_clicksign.js';
import * as PL from './_planos.js';
import * as NV from './_novo.js';

export const config = { api: { bodyParser: false } };

const iguais = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, n);
const urlOk = (u) => !u || (/^https:\/\/[^\s<>"']{4,500}$/.test(u));
const H = 3600000;

// ---------------- Meta ----------------
async function webhookMeta(req, res) {
  if (req.method === 'GET') {
    const q = req.query || {};
    if (q['hub.mode'] === 'subscribe' && process.env.WHATSAPP_VERIFY_TOKEN && iguais(q['hub.verify_token'], process.env.WHATSAPP_VERIFY_TOKEN)) return res.status(200).send(String(q['hub.challenge'] || ''));
    return res.status(403).send('forbidden');
  }
  if (req.method !== 'POST') return res.status(405).end();
  const cru = await corpoCru(req);
  if (!assinaturaOk(cru, req.headers['x-hub-signature-256'])) { console.error('wa webhook: assinatura inválida'); return res.status(401).end(); }
  let b; try { b = JSON.parse(cru); } catch (e) { return res.status(400).end(); }
  const tarefas = [];
  for (const en of (b.entry || [])) {
    for (const ch of (en.changes || [])) {
      const v = ch.value || {};
      if (ch.field === 'messages') {
        const nomes = {}; (v.contacts || []).forEach((c) => { nomes[c.wa_id] = c.profile && c.profile.name; });
        for (const m of (v.messages || [])) tarefas.push(processarMensagem(m, nomes[m.from]).catch((e) => console.error('wa msg', mascTel(m.from), e && e.message)));
        for (const s of (v.statuses || [])) tarefas.push(atualizarStatus(s));
      } else if (ch.field === 'smb_message_echoes') {
        for (const m of (v.message_echoes || [])) tarefas.push(processarEco(m).catch((e) => console.error('wa eco', e && e.message)));
      }
    }
  }
  await Promise.all(tarefas);
  return res.status(200).json({ ok: true });
}

// ---------------- Asaas ----------------
async function webhookAsaas(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!process.env.ASAAS_WEBHOOK_TOKEN || !iguais(req.headers['asaas-access-token'], process.env.ASAAS_WEBHOOK_TOKEN)) return res.status(401).end();
  let b; try { b = JSON.parse(await corpoCru(req)); } catch (e) { return res.status(400).end(); }
  const id = b.id || (b.event + ':' + (b.payment && b.payment.id) + ':' + (b.payment && b.payment.status));
  if (!(await primeiraVez('a:' + id, 'asaas'))) return res.json({ ok: true, repetido: true });
  try { return res.json(await eventoAsaas(b)); } catch (e) { console.error('asaas evento', e && e.message); return res.status(500).json({ ok: false }); }
}

// ---------------- cron ----------------
async function cronRegua(req, res) {
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ ok: false });
  const simular = (req.query || {}).simular === '1';
  try {
    const inicio = Date.now();
    const r = await rodarRegua({ simularSomente: simular });
    // conversas com a equipe há mais de 24h sem resposta voltam para a IA (o cliente nunca fica sem resposta)
    if (!simular) {
      const L = await get('wa_conversas', { modo: 'humano', 'humano_ate<': agoraIso() }, null, 200);
      for (const c of (L || [])) { await upd('wa_conversas', { id: c.id }, { modo: 'ia', humano_ate: null }); }
      // material do suporte que não subiu para o Drive: nova tentativa (até 3 por arquivo; depois, alerta para a equipe)
      try { r.drive = await DR.processarFila({ prazo: inicio + 55000 }); } catch (e) { r.drive = { erro: 'fila indisponível' }; }
      try { r.assinaturas = await rodarAssinaturas({ prazo: inicio + 58000 }); } catch (e) { r.assinaturas = { erro: 'indisponível' }; }
      // aviso do site agendado no Financeiro (só os que chegaram na hora; confirmados na tela pelo Isaque)
      try { r.avisos_site = await rodarAvisosSite(); } catch (e) { r.avisos_site = { erro: 'indisponível' }; }
    }
    return res.json(r);
  } catch (e) { console.error('regua', e && e.message); return res.status(500).json({ ok: false, erro: 'erro interno' }); }
}

// ---------------- admin ----------------
const CONFIG_CHAVES = ['manual_ia', 'textos_menu', 'horario', 'avisos', 'whatsapp_comercial', 'numeros_alerta', 'ia_pausa_quando_equipe_responde_horas', 'proposta_whatsapp_auto', 'push_tudo', 'regras_comuns', 'ia_modelo', 'ia_max_tokens', 'ia_max_dia', 'ia_aberto_ligado', 'ia_max_tokens_aberto', 'ia_limite_total_usd', 'ia_limite_aberto_usd'];
function validarConfig(chave, v) {
  switch (chave) {
    case 'manual_ia': return typeof v === 'string' && v.length >= 200 && v.length <= 20000 ? v : null;
    case 'textos_menu': { if (!v || typeof v !== 'object') return null; const o = {}; for (const k of Object.keys(MENU_PADRAO)) if (typeof v[k] === 'string' && v[k].trim()) o[k] = txt(v[k], 1000); return o; }
    case 'horario': { const d = Array.isArray(v && v.dias) ? v.dias.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6) : null; const i = Number(v && v.inicio), f = Number(v && v.fim); return d && d.length && i >= 0 && f <= 24 && i < f ? { dias: d, inicio: i, fim: f } : null; }
    case 'avisos': return Array.isArray(v) && v.length <= 20 ? v.filter((a) => a && /^\d{4}-\d{2}-\d{2}$/.test(a.inicio) && (!a.fim || /^\d{4}-\d{2}-\d{2}$/.test(a.fim))).map((a) => ({ inicio: a.inicio, fim: a.fim || a.inicio, texto: txt(a.texto, 300), fechado: a.fechado !== false })) : null;
    case 'whatsapp_comercial': return normTel(v) || null;
    case 'numeros_alerta': return Array.isArray(v) && v.length <= 5 ? v.map((n) => ({ nome: txt(n && n.nome, 40), telefone: normTel(n && n.telefone) })).filter((n) => n.telefone) : null;
    case 'ia_pausa_quando_equipe_responde_horas': { const n = Number(v); return n >= 1 && n <= 72 ? n : null; }
    case 'proposta_whatsapp_auto': return v === true || v === false ? v : null;
    case 'push_tudo': return v === true || v === false ? v : null;
    case 'regras_comuns': return typeof v === 'string' && v.length <= 3000 ? txt(v.replace(/\r/g, ''), 3000).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '') || PL.REGRAS_COMUNS_PADRAO : null;
    case 'ia_modelo': return MODELOS[v] ? v : null;
    case 'ia_max_tokens': { const n = Number(v); return Number.isInteger(n) && n >= 100 && n <= 1000 ? n : null; }
    case 'ia_max_dia': { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 200 ? n : null; }
    case 'ia_aberto_ligado': return v === true || v === false ? v : null;
    case 'ia_max_tokens_aberto': { const n = Number(v); return Number.isInteger(n) && n >= 200 && n <= 1500 ? n : null; }
    case 'ia_limite_total_usd': case 'ia_limite_aberto_usd': { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n >= 0 && n <= 1000 ? n : null; }
    default: return null;
  }
}
const CAMPOS_CLIENTE = ['plano', 'nome', 'nome_contato', 'cnpj', 'email_responsavel', 'asaas_customer_id', 'vencimento_dia', 'clausula_atraso', 'pausa_automatica', 'status', 'manual_gravacao_url', 'drive_url', 'onboarding_url', 'onboarding_senha_id', 'observacoes'];
const NICHOS_CLI = ['arquiteto', 'loja', 'construtora', 'planejados', 'automacao', 'revestimento', 'materiais', 'outro'];
const dataOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(Date.parse(v + 'T12:00:00Z'));
// campos da ficha completa: só entram depois do SQL db/2026-12-11_ficha_cliente.sql (fichaNova = true)
function validarFicha(c, o) {
  o.nicho = NICHOS_CLI.includes(c.nicho) ? c.nicho : null;
  for (const k of ['inicio_contrato', 'fim_contrato']) { const v = String(c[k] || '').trim(); if (v && !dataOk(v)) return 'data inválida (' + k.replace('_contrato', '') + ')'; o[k] = v || null; }
  if (o.inicio_contrato && o.fim_contrato && o.fim_contrato < o.inicio_contrato) return 'o término não pode ser antes do início';
  o.nome_fantasia = txt(c.nome_fantasia, 160) || null; o.razao_social = txt(c.razao_social, 200) || null; o.endereco = txt(c.endereco, 300) || null;
  o.instagram = (txt(c.instagram, 80) || '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '@').replace(/\/$/, '') || null;
  o.email_financeiro = txt(c.email_financeiro, 200).toLowerCase() || null; if (o.email_financeiro && !emailValido(o.email_financeiro)) return 'e-mail financeiro inválido';
  o.nome_responsavel = txt(c.nome_responsavel, 120) || null;
  const tel = String(c.telefone_responsavel || '').replace(/\D/g, ''); o.telefone_responsavel = tel ? (tel.length <= 11 ? '55' + tel : tel) : null;
  if (o.telefone_responsavel && !/^[0-9]{12,13}$/.test(o.telefone_responsavel)) return 'WhatsApp do responsável inválido';
  o.clicksign_url = txt(c.clicksign_url, 500) || null; if (o.clicksign_url && !/^https:\/\//.test(o.clicksign_url)) return 'link da Clicksign: use um link https';
  if (c.valor_mensal !== undefined) { const v = c.valor_mensal === '' || c.valor_mensal == null ? null : Number(String(c.valor_mensal).replace(/\./g, '').replace(',', '.')); if (v != null && (!isFinite(v) || v < 0 || v > 1000000)) return 'valor mensal inválido'; o.valor_mensal = v; }
  return null;
}
function validarCliente(c, fichaNova, rascunho = false) {
  const o = {};
  o.nome = txt(c.nome, 120); if (!o.nome) return { erro: 'nome obrigatório' };
  o.nome_contato = txt(c.nome_contato, 80) || null;
  o.cnpj = String(c.cnpj || '').replace(/\D/g, ''); if (!docValido(o.cnpj)) return { erro: 'CPF ou CNPJ inválido (confira os números)' };
  o.email_responsavel = txt(c.email_responsavel, 200).toLowerCase(); if (!emailValido(o.email_responsavel)) { if (rascunho && !o.email_responsavel) o.email_responsavel = null; else return { erro: 'e-mail do responsável é obrigatório (é para onde vai o código)' }; }
  o.asaas_customer_id = txt(c.asaas_customer_id, 40) || null; if (o.asaas_customer_id && !/^cus_[A-Za-z0-9]+$/.test(o.asaas_customer_id)) return { erro: 'ID do Asaas inválido (começa com cus_)' };
  o.vencimento_dia = c.vencimento_dia == null || c.vencimento_dia === '' ? null : Number(c.vencimento_dia); if (o.vencimento_dia != null && ![10, 20].includes(o.vencimento_dia)) return { erro: 'vencimento: dia 10 ou 20' };
  o.clausula_atraso = txt(c.clausula_atraso, 12) || null; if (o.clausula_atraso && !/^[0-9]{1,2}(\.[0-9]{1,2})?[a-z]?$/i.test(o.clausula_atraso)) return { erro: 'cláusula: ex. 5.4' };
  o.pausa_automatica = c.pausa_automatica !== false;
  o.status = (fichaNova ? ['onboarding', 'ativo', 'pausado', 'encerrado', 'rascunho'] : ['ativo', 'pausado', 'encerrado']).includes(c.status) ? c.status : 'ativo';
  for (const k of ['manual_gravacao_url', 'drive_url', 'onboarding_url']) { o[k] = txt(c[k], 500) || null; if (!urlOk(o[k])) return { erro: k + ': use um link https' }; }
  o.onboarding_senha_id = UUID.test(String(c.onboarding_senha_id || '')) ? c.onboarding_senha_id : null;
  o.observacoes = txt(c.observacoes, 1000) || null;
  if (fichaNova) { const e = validarFicha(c, o); if (e) return { erro: e }; }
  // o plano NÃO passa por aqui: só por "plano_definir" (registra quem alterou) ou pelo contrato da Clicksign
  return { dados: o };
}

// a Ju (perfil atendimento) não acessa Ajustes, Financeiro detalhado nem o cadastro (CNPJ/e-mail definem quem vê o financeiro)
const SO_ISAQUE = new Set(['config', 'config_salvar', 'templates', 'templates_criar', 'teste_envio', 'senhas', 'senha_salvar', 'senha_remover', 'cobranca', 'regua_pular', 'regua_simular',
  'cliente_status', 'cliente_salvar', 'contato_salvar', 'contato_acao', 'asaas_buscar', 'clientes', 'financeiro', 'metas_get', 'metas_salvar',
  'planos_regras', 'planos_regras_salvar', 'plano_definir', 'clicksign_buscar', 'cliente_confirmar', 'kb_lista', 'kb_salvar', 'kb_excluir', 'excecoes_salvar', 'contato_promover',
  'cnpj_consultar', 'novo_cliente', 'novo_cliente_rascunho', 'asaas_preparar', 'asaas_criar', 'bot_testar',
  'cobranca_tipo', 'contato_cobranca', 'regua_simular_cliente', 'assinaturas_simular', 'site_aviso_previa', 'site_aviso_agendar', 'site_aviso_cancelar', 'site_avisos', 'templates_status']);

async function admin(req, res, b) {
  const S = await sessao(req);
  if (!S) return res.status(401).json({ ok: false, erro: 'sessão' });
  const a = b.acao, u = S.u;
  if (u !== 'isaque' && SO_ISAQUE.has(a)) return res.status(403).json({ ok: false, erro: 'sem permissão' });
  try {
    switch (a) {
      // ----- Studio OS
      case 'eu': return res.json({ ok: true, usuario: u, sql: await OS.sqlPronto() });
      case 'inicio': return res.json(await OS.inicio(u));
      case 'clientes_os': return res.json(await OS.clientesOS(u));
      case 'ficha': return res.json(await OS.ficha(u, b.id));
      case 'nota_add': return res.json(await OS.notaAdd(u, b.cliente_id, b.texto));
      case 'senha_cliente': return res.json(await OS.senhaDoCliente(b.id));
      case 'financeiro': return res.json(await OS.financeiro());
      case 'busca': return res.json(await OS.busca(u, b.q));
      case 'metas_get': return res.json(await OS.metasGet());
      case 'metas_salvar': return res.json(await OS.metasSalvar(b.metas));
      // ----- planos e Clicksign (só Isaque)
      case 'planos_regras': {
        let L = [], semSql = false;
        try { L = await PL.regrasTodas(); } catch (e) { semSql = true; }   // antes do SQL db/2026-12-03_clicksign_planos.sql
        return res.json({ ok: true, sem_sql: semSql, lista: L, campos: PL.CAMPOS, nomes: PL.NOMES, regras_comuns: await cfg('regras_comuns', PL.REGRAS_COMUNS_PADRAO), padrao_comuns: PL.REGRAS_COMUNS_PADRAO, clicksign: { token: CS.tokenConfigurado(), webhook: CS.segredoConfigurado() } });
      }
      case 'planos_regras_salvar': return res.json(await PL.salvarRegras(u, b.regras));
      // ----- base de respostas do bot + IA (só Isaque)
      case 'kb_lista': {
        const r = await KB.kbTodas(); const c = await iaConfig(); const uso = await usoDoMes();
        return res.json({ ...r, ia: { ligada: iaLigada(), ia_ativa: process.env.IA_ATIVA === 'true', chave: !!process.env.ANTHROPIC_API_KEY, ...c, padrao: { ...IA_PADRAO, ...ROTEADOR_PADRAO }, modelos: Object.keys(MODELOS).map((k) => ({ id: k, nome: MODELOS[k].nome })), gasto_usd: Number(uso.custo_usd || 0), limite_usd: c.limite_total_usd, por_modelo: await usoPorModelo() } });
      }
      case 'kb_salvar': return res.json(await KB.kbSalvar(u, b.item));
      // ----- equipe do cliente (aba da ficha): cadastrar colaborador já verificado, promover (só Isaque), desativar/reativar
      // ----- cliente novo a partir da proposta fechada (parte 3)
      case 'cnpj_consultar': return res.json(await NV.consultarCnpj(b.cnpj));
      case 'novo_cliente_rascunho': {   // retomar o "Salvar depois" da mesma proposta
        if (!UUID.test(String(b.proposta_id || ''))) return res.json({ ok: true, cliente: null });
        try { return res.json({ ok: true, cliente: await um('wa_clientes', { proposta_id: b.proposta_id }, 'created_at desc') }); } catch (e) { return res.json({ ok: true, cliente: null }); }
      }
      case 'novo_cliente': {
        if (!(await OS.fichaPronta())) return res.json({ ok: false, erro: 'falta rodar o SQL db/2026-12-11_ficha_cliente.sql no Supabase' });
        const criar = b.modo === 'criar', d = { ...(b.cliente || {}) };
        // duração em meses calcula o término (início + N meses − 1 dia)
        const meses = parseInt(b.duracao_meses, 10);
        if (!d.fim_contrato && dataOk(String(d.inicio_contrato || '')) && meses >= 1 && meses <= 60) { const x = new Date(d.inicio_contrato + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + meses); x.setUTCDate(x.getUTCDate() - 1); d.fim_contrato = x.toISOString().slice(0, 10); }
        d.status = criar ? 'onboarding' : 'rascunho';
        const v = validarCliente(d, true, !criar); if (v.erro) return res.json({ ok: false, erro: v.erro });
        if (criar && !v.dados.inicio_contrato) return res.json({ ok: false, erro: 'informe o início do contrato' });
        const set = { ...v.dados, updated_at: agoraIso() };
        if (UUID.test(String(b.proposta_id || ''))) set.proposta_id = b.proposta_id;
        if (['v1', 'p1', 'p2', 'p3'].includes(b.plano)) Object.assign(set, { plano: b.plano, plano_status: 'confirmado', plano_alterado_por: u, plano_alterado_em: agoraIso() });
        let cli = await um('wa_clientes', { cnpj: v.dados.cnpj });
        if (cli && !(cli.status === 'rascunho' || cli.rascunho === true) && cli.id !== b.id) return res.json({ ok: false, erro: 'já existe um cliente com este CPF/CNPJ' });
        if (b.id && UUID.test(b.id) && !cli) cli = await um('wa_clientes', { id: b.id });
        cli = cli ? await upd('wa_clientes', { id: cli.id }, { ...set, rascunho: false }) : await ins('wa_clientes', set);
        if (!criar) return res.json({ ok: true, cliente: cli, rascunho: true });
        // responsável no WhatsApp (confirma pelo código na primeira conversa)
        const tel = normTel(v.dados.telefone_responsavel);
        if (tel) {
          const ja = await um('wa_contatos', { telefone: tel });
          if (!ja) await ins('wa_contatos', { cliente_id: cli.id, telefone: tel, perfil: 'responsavel', nome: v.dados.nome_responsavel || null });
          else if (!ja.cliente_id || ja.cliente_id === cli.id) await upd('wa_contatos', { id: ja.id }, { cliente_id: cli.id, perfil: 'responsavel', nome: v.dados.nome_responsavel || ja.nome, ativo: true });
        }
        const pend = await NV.criarPendencias(cli.id);
        await OS.notaAdd(u, cli.id, 'Cliente criado a partir da proposta fechada.' + (pend ? '' : ' (checklist indisponível: falta o SQL da parte 3)')).catch(() => null);
        return res.json({ ok: true, cliente: cli, pendencias: pend, aviso: pend ? null : 'Cliente criado. Para o checklist de cadastro, rode o SQL db/2026-12-11_novo_cliente.sql.' });
      }
      case 'pend_marcar': return res.json(await NV.pendMarcar(u, b.cliente_id, b.tipo, b.feito !== false));
      case 'pend_abertas': return res.json(await NV.pendenciasAbertas());
      case 'asaas_preparar': if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' }); return res.json(await NV.asaasPreparar(b.id, hojeBR()));
      case 'asaas_criar': {
        if (b.confirmar !== true) return res.json({ ok: false, erro: 'confirme na tela antes de criar' });   // nada é criado sem o clique de confirmação
        if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' });
        const r = await NV.asaasCriar(u, b.id, hojeBR());
        if (r.ok) await OS.notaAdd(u, b.id, `Asaas: ${r.assinatura_nova ? 'cliente e assinatura criados' : 'assinatura já existia e foi vinculada'} (${r.assinatura_id}).`).catch(() => null);
        return res.json(r);
      }
      case 'onb_senha_temp': if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' }); return res.json(await NV.senhaTemporaria(b.id));
      // ----- Ajustes › Testar o bot: SIMULAÇÃO, até 5 perguntas por chamada (nada é enviado)
      case 'bot_testar': {
        const L = (Array.isArray(b.perguntas) ? b.perguntas : []).slice(0, 5).map((x) => txt(x, 500)).filter(Boolean);
        if (!L.length) return res.json({ ok: false, erro: 'escreva uma pergunta' });
        const perfil = ['visitante', 'equipe', 'responsavel'].includes(b.perfil) ? b.perfil : 'responsavel', plano = ['v1', 'p1', 'p2', 'p3'].includes(b.plano) ? b.plano : null;
        const data = typeof b.data === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(b.data) ? b.data + (/[zZ]|[+-]\d{2}:?\d{2}$/.test(b.data) ? '' : '-03:00') : null;   // "simular data" (hora de Brasília)
        const cliente = UUID.test(String(b.cliente_id || '')) ? b.cliente_id : null;   // "cliente": ficha real, só leitura
        const out = [];
        for (const pq of L) { try { out.push({ pergunta: pq, ...(await simularBot(pq, { perfil, plano, data, cliente })) }); } catch (e) { out.push({ pergunta: pq, resposta: '', origem: 'erro', detalhe: String(e && e.message || e).slice(0, 120) }); } }
        return res.json({ ok: true, ia: iaLigada(), lista: out });
      }
      // ----- follow-up: arquivo automático (mais de 60 dias sem ação) e "Restaurar" (parte 4)
      case 'follow_restauradas': {
        try { const L = (await get('os_follow', {}, 'restaurada_em desc', 1000)) || []; const m = {}; L.forEach((x) => { m[x.proposta_id] = x.restaurada_em; }); return res.json({ ok: true, mapa: m }); }
        catch (e) { return res.json({ ok: true, mapa: {}, sem_sql: true }); }
      }
      case 'follow_restaurar': {
        if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' });
        try {
          const ja = await um('os_follow', { proposta_id: b.id });
          const r = ja ? await upd('os_follow', { proposta_id: b.id }, { restaurada_em: agoraIso(), restaurada_por: u }) : await ins('os_follow', { proposta_id: b.id, restaurada_por: u });
          return res.json({ ok: true, restaurada_em: r && r.restaurada_em });
        } catch (e) { return res.json({ ok: false, erro: 'falta rodar o SQL db/2026-12-11_follow_arquivo.sql no Supabase' }); }
      }
      case 'equipe_salvar': {
        if (!UUID.test(String(b.cliente_id || ''))) return res.json({ ok: false, erro: 'cliente' });
        const cli = await um('wa_clientes', { id: b.cliente_id }); if (!cli) return res.json({ ok: false, erro: 'cliente não encontrado' });
        const nome = txt(b.nome, 80), cargo = txt(b.cargo, 80) || null, tel = normTel(b.telefone);
        if (!nome) return res.json({ ok: false, erro: 'informe o nome' });
        if (!tel) return res.json({ ok: false, erro: 'WhatsApp inválido (DDD + número)' });
        const ja = await um('wa_contatos', { telefone: tel });
        if (ja && ja.cliente_id && ja.cliente_id !== cli.id && ja.ativo) return res.json({ ok: false, erro: 'este número já está em outro cliente' });
        if (ja && ja.cliente_id === cli.id && ja.perfil === 'responsavel') return res.json({ ok: false, erro: 'este número já é responsável deste cliente' });
        const dados = { cliente_id: cli.id, nome, perfil: 'equipe', verificado_em: agoraIso(), tentativas_codigo: 0, bloqueado_ate: null, ativo: true };
        let ct;
        try { ct = ja ? await upd('wa_contatos', { id: ja.id }, { ...dados, cargo }) : await ins('wa_contatos', { ...dados, telefone: tel, cargo }); }
        catch (e) { ct = ja ? await upd('wa_contatos', { id: ja.id }, dados) : await ins('wa_contatos', { ...dados, telefone: tel }); }   // antes do SQL da parte 2 (sem cargo)
        await OS.notaAdd(u, cli.id, `${nome}${cargo ? ' (' + cargo + ')' : ''} cadastrado(a) na equipe do cliente: WhatsApp final ${tel.slice(-4)}.`).catch(() => null);
        return res.json({ ok: true, contato: ct });
      }
      case 'contato_promover': case 'contato_desativar': case 'contato_reativar': {
        if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' });
        const ct = await um('wa_contatos', { id: b.id }); if (!ct || !ct.cliente_id) return res.json({ ok: false, erro: 'contato não encontrado' });
        if (a !== 'contato_promover' && ct.perfil === 'responsavel' && u !== 'isaque') return res.json({ ok: false, erro: 'só o Isaque altera um responsável' });
        const set = a === 'contato_promover' ? { perfil: 'responsavel' } : { ativo: a === 'contato_reativar' };
        const r = await upd('wa_contatos', { id: ct.id }, set);
        const fim = ct.telefone.slice(-4);
        await OS.notaAdd(u, ct.cliente_id, a === 'contato_promover' ? `WhatsApp final ${fim} (${ct.nome || 'sem nome'}) promovido a responsável.` : `WhatsApp final ${fim} (${ct.nome || 'sem nome'}) ${a === 'contato_reativar' ? 'reativado' : 'desativado'} no suporte.`).catch(() => null);
        return res.json({ ok: true, contato: r });
      }
      // e-mail do contato (avisos). NÃO é o e-mail dos códigos (wa_clientes.email_responsavel, só no cadastro)
      case 'contato_email': {
        if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' });
        const ct = await um('wa_contatos', { id: b.id }); if (!ct || !ct.cliente_id) return res.json({ ok: false, erro: 'contato não encontrado' });
        if (ct.perfil === 'responsavel' && u !== 'isaque') return res.json({ ok: false, erro: 'só o Isaque altera um responsável' });
        if (!('email' in ct)) return res.json({ ok: false, erro: 'falta rodar o SQL db/2026-12-11_contato_email.sql no Supabase' });
        const em = String(b.email == null ? '' : b.email).trim().toLowerCase();
        if (em && !emailValido(em)) return res.json({ ok: false, erro: 'e-mail inválido' });
        const r = await upd('wa_contatos', { id: ct.id }, { email: em || null });
        await OS.notaAdd(u, ct.cliente_id, `E-mail de ${ct.nome || 'contato'} (WhatsApp final ${ct.telefone.slice(-4)}) ${em ? 'atualizado' : 'apagado'} na equipe do cliente.`).catch(() => null);
        return res.json({ ok: true, contato: r });
      }
      // ----- "Sugerir resposta" para os grupos (Isaque e Ju): nada é enviado, só aparece para copiar
      case 'sugerir': {
        if (!UUID.test(String(b.cliente_id || ''))) return res.json({ ok: false, erro: 'escolha o cliente' });
        const pergunta = txt(b.pergunta, 2000); if (pergunta.length < 3) return res.json({ ok: false, erro: 'cole a pergunta do cliente' });
        const cli = await um('wa_clientes', { id: b.cliente_id }); if (!cli) return res.json({ ok: false, erro: 'cliente não encontrado' });
        const plano = await PL.planoDoCliente(cli);
        const base = await KB.kbAtiva(plano.conhecido ? plano.codigo : null);
        const exc = KB.excecoesDe(cli);
        const excecoes = exc.tem ? exc.lista.concat(exc.texto ? [exc.texto] : []) : [];
        const achados = KB.buscarKb(base, pergunta).slice(0, 3).map((r) => ({ tema: r.tema, resposta: r.resposta, encaminhar: !!r.encaminhar }));
        if (iaLigada()) {
          const r = await sugerirIA({ cliente: { empresa: cli.nome }, plano, base: KB.kbParaIA(base), excecoes: exc, pergunta });
          if (r.ok) return res.json({ ok: true, modo: 'ia', resposta: r.resposta, passar_para_equipe: r.passar_para_equipe, observacao: r.observacao, excecoes, plano: plano.conhecido ? PL.NOMES[plano.codigo] : null, alternativas: achados });
          // IA falhou ou no limite: cai na busca da base
          return res.json({ ok: true, modo: 'busca', aviso: 'a IA não respondeu agora (' + r.motivo + '): mostrei a resposta padrão mais próxima', resposta: achados[0] ? achados[0].resposta : '', tema: achados[0] ? achados[0].tema : null, passar_para_equipe: !!(achados[0] && achados[0].encaminhar), excecoes, plano: plano.conhecido ? PL.NOMES[plano.codigo] : null, alternativas: achados.slice(1) });
        }
        return res.json({ ok: true, modo: 'busca', resposta: achados[0] ? achados[0].resposta : '', tema: achados[0] ? achados[0].tema : null, passar_para_equipe: !!(achados[0] && achados[0].encaminhar), excecoes, plano: plano.conhecido ? PL.NOMES[plano.codigo] : null, alternativas: achados.slice(1) });
      }
      case 'kb_excluir': return res.json(await KB.kbExcluir(b.id));
      case 'excecoes_salvar': {
        if (!UUID.test(String(b.cliente_id || ''))) return res.json({ ok: false, erro: 'id' });
        const c = await upd('wa_clientes', { id: b.cliente_id }, { ...KB.validarExcecoes(b), updated_at: agoraIso() });
        if (!c) return res.json({ ok: false, erro: 'cliente não encontrado' });
        try { await OS.notaAdd(u, c.id, 'Exceções combinadas atualizadas.'); } catch (e) { /* anotação é opcional */ }
        return res.json({ ok: true, excecoes: c.excecoes, excecoes_marcadores: c.excecoes_marcadores });
      }
      case 'plano_definir': {
        if (!UUID.test(String(b.cliente_id || ''))) return res.json({ ok: false, erro: 'id' });
        const plano = b.plano ? String(b.plano) : null;
        if (plano && !PL.codigoValido(plano)) return res.json({ ok: false, erro: 'plano inválido' });
        const c = await upd('wa_clientes', { id: b.cliente_id }, { plano, plano_status: plano ? 'confirmado' : 'a_confirmar', plano_alterado_por: u, plano_alterado_em: agoraIso(), updated_at: agoraIso() });
        if (!c) return res.json({ ok: false, erro: 'cliente não encontrado' });
        if (plano) { const A = (await get('wa_alertas', { cliente_id: c.id, tipo: 'plano_a_confirmar', resolvido_em: null }, null, 20)) || []; for (const x of A) await upd('wa_alertas', { id: x.id }, { resolvido_em: agoraIso() }); }
        try { await OS.notaAdd(u, c.id, 'Plano ' + (plano ? 'definido como ' + PL.NOMES[plano] : 'marcado como "a confirmar"') + ' (escolha manual).'); } catch (e) { /* anotação é opcional */ }
        return res.json({ ok: true, plano: c.plano, plano_status: c.plano_status, por: u, em: c.plano_alterado_em });
      }
      case 'clicksign_buscar': {
        if (!UUID.test(String(b.cliente_id || ''))) return res.json({ ok: false, erro: 'id' });
        const c = await um('wa_clientes', { id: b.cliente_id }); if (!c) return res.json({ ok: false, erro: 'cliente não encontrado' });
        return res.json(await CS.buscarContratoDoCliente(c, u));
      }
      case 'cliente_confirmar': {   // tira do rascunho (cliente criado pelo contrato da Clicksign)
        if (!UUID.test(String(b.cliente_id || ''))) return res.json({ ok: false, erro: 'id' });
        const c = await um('wa_clientes', { id: b.cliente_id }); if (!c) return res.json({ ok: false, erro: 'cliente não encontrado' });
        if (!emailValido(c.email_responsavel)) return res.json({ ok: false, erro: 'antes, preencha o e-mail do responsável em "Editar cadastro"' });
        await upd('wa_clientes', { id: c.id }, { rascunho: false, updated_at: agoraIso() });
        const A = (await get('wa_alertas', { cliente_id: c.id, tipo: 'contrato', resolvido_em: null }, null, 20)) || []; for (const x of A) await upd('wa_alertas', { id: x.id }, { resolvido_em: agoraIso() });
        return res.json({ ok: true });
      }
      // ----- app de atendimento
      case 'inbox': return res.json(await OS.inbox(u, b.desde));
      case 'conversa': return res.json(await OS.conversa(u, b.id, b.desde));
      case 'enviar': return res.json(await OS.enviarEquipe(u, b.id, b.texto));
      case 'comentario': return res.json(await OS.comentario(u, b.id, b.texto));
      case 'assumir': case 'devolver': case 'resolver': return res.json(await OS.acaoConversa(u, b.id, a));
      case 'respostas': return res.json(await OS.respostas());
      case 'respostas_salvar': return res.json(await OS.respostasSalvar(b.lista));
      case 'push_chave': return res.json(await OS.pushChave());
      case 'push_inscrever': return res.json(await OS.pushInscrever(u, b.inscricao, b.aparelho));
      case 'push_sair': return res.json(await OS.pushSair(b.endpoint));
      case 'push_teste': return res.json(await OS.pushTeste(u));
      case 'painel': {
        const uso = await usoDoMes();
        const env = { WHATSAPP_TOKEN: !!process.env.WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID: !!process.env.WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_WABA_ID: !!process.env.WHATSAPP_WABA_ID, WHATSAPP_APP_SECRET: !!process.env.WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN: !!process.env.WHATSAPP_VERIFY_TOKEN, WHATSAPP_ATIVO: waAtivo(), TESTE_WHATSAPP: !!normTel(process.env.TESTE_WHATSAPP), ANTHROPIC_API_KEY: !!process.env.ANTHROPIC_API_KEY, IA_ATIVA: process.env.IA_ATIVA === 'true', ASAAS_API_KEY: asaasConfigurado(), ASAAS_WEBHOOK_TOKEN: !!process.env.ASAAS_WEBHOOK_TOKEN, CRON_SECRET: !!process.env.CRON_SECRET };
        return res.json({ ok: true, env, modo: waAtivo() ? 'envio' : 'simulacao', ia: { ligada: iaLigada(), modelo: (await iaConfig()).modelo, gasto_usd: Number(uso.custo_usd || 0), chamadas: uso.chamadas || 0, limite_usd: (await iaConfig()).limite_total_usd }, alertas: await contar('wa_alertas', { resolvido_em: null }), nao_lidas: await contar('wa_conversas', { 'nao_lidas>': 0 }), humano: await contar('wa_conversas', { modo: 'humano' }) });
      }
      case 'conversas': {
        const f = {}; if (b.filtro === 'humano' || b.filtro === 'ia') f.modo = b.filtro; if (b.filtro === 'nao_lidas') f['nao_lidas>'] = 0; if (b.filtro === 'visitantes') f.cliente_id = null;
        const L = await get('wa_conversas', f, 'ultima_msg_em desc', 100);
        const cli = await get('wa_clientes', {}, null, 1000); const nm = {}; (cli || []).forEach((c) => { nm[c.id] = c.nome; });
        const ct = await get('wa_contatos', { ativo: true }, null, 1000); const pf = {}; (ct || []).forEach((c) => { pf[c.telefone] = c; });
        return res.json({ ok: true, lista: (L || []).filter((c) => c.ultima_msg_em).map((c) => ({ id: c.id, telefone: c.telefone, nome: (pf[c.telefone] && pf[c.telefone].nome) || c.nome_wa || '', cliente: nm[c.cliente_id] || '', perfil: pf[c.telefone] ? pf[c.telefone].perfil : '', modo: c.modo, nao_lidas: c.nao_lidas, ultima: c.ultima_msg_em, janela: !!(c.ultima_msg_cliente_em && Date.parse(c.ultima_msg_cliente_em) > Date.now() - 24 * H) })) });
      }
      case 'mensagens': {
        if (!UUID.test(b.id || '')) return res.json({ ok: false, erro: 'id' });
        const conv = await um('wa_conversas', { id: b.id }); if (!conv) return res.json({ ok: false, erro: 'não encontrada' });
        const L = await get('wa_mensagens', { conversa_id: b.id }, 'created_at desc', 150);
        await upd('wa_conversas', { id: b.id }, { nao_lidas: 0 });
        return res.json({ ok: true, conversa: { id: conv.id, telefone: conv.telefone, modo: conv.modo, humano_ate: conv.humano_ate, janela: !!(conv.ultima_msg_cliente_em && Date.parse(conv.ultima_msg_cliente_em) > Date.now() - 24 * H) }, lista: (L || []).reverse().map((m) => ({ id: m.id, direcao: m.direcao, origem: m.origem, tipo: m.tipo, conteudo: m.conteudo, status: m.status, simulado: m.simulado, erro: m.erro, em: m.created_at })) });
      }
      case 'responder': {
        if (!UUID.test(b.id || '')) return res.json({ ok: false, erro: 'id' });
        const conv = await um('wa_conversas', { id: b.id }); if (!conv) return res.json({ ok: false, erro: 'não encontrada' });
        const t = txt(b.texto, 4000); if (!t) return res.json({ ok: false, erro: 'mensagem vazia' });
        if (!(conv.ultima_msg_cliente_em && Date.parse(conv.ultima_msg_cliente_em) > Date.now() - 24 * H)) return res.json({ ok: false, erro: 'fora da janela de 24h: use "retomar conversa"' });
        const r = await texto(conv.telefone, t, { origem: 'equipe_admin', conversa_id: conv.id, autor: u });
        const assumida = conv.modo === 'humano' && !conv.humano_ate;   // assumida: a IA só volta com Resolver/Devolver
        await upd('wa_conversas', { id: conv.id }, { modo: 'humano', humano_desde: assumida ? conv.humano_desde || agoraIso() : agoraIso(), humano_ate: assumida ? null : new Date(Date.now() + 24 * H).toISOString(), ultima_msg_em: agoraIso() });
        return res.json(r.ok ? { ok: true, simulado: !!r.simulado } : { ok: false, erro: r.erro });
      }
      case 'retomar': {
        if (!UUID.test(b.id || '')) return res.json({ ok: false, erro: 'id' });
        const conv = await um('wa_conversas', { id: b.id }); if (!conv) return res.json({ ok: false, erro: 'não encontrada' });
        const nome = txt(b.nome, 40) || 'tudo bem', assunto = txt(b.assunto, 80) || 'o seu atendimento';
        const r = await template(conv.telefone, 'retomar_conversa', [nome, assunto], { origem: 'equipe_admin', conversa_id: conv.id, autor: u });
        return res.json(r.ok ? { ok: true, simulado: !!r.simulado } : { ok: false, erro: r.erro });
      }
      case 'modo': {
        if (!UUID.test(b.id || '') || !['ia', 'humano'].includes(b.modo)) return res.json({ ok: false, erro: 'dados' });
        await upd('wa_conversas', { id: b.id }, b.modo === 'humano' ? { modo: 'humano', humano_desde: agoraIso(), humano_ate: new Date(Date.now() + 24 * H).toISOString() } : { modo: 'ia', humano_ate: null });
        return res.json({ ok: true });
      }
      case 'alertas': {
        const L = await get('wa_alertas', b.todos ? {} : { resolvido_em: null }, 'created_at desc', 100);
        const cli = await get('wa_clientes', {}, null, 1000); const nm = {}; (cli || []).forEach((c) => { nm[c.id] = c.nome; });
        return res.json({ ok: true, lista: (L || []).map((x) => ({ ...x, cliente: nm[x.cliente_id] || '' })) });
      }
      case 'alerta_resolver': {
        if (!UUID.test(b.id || '')) return res.json({ ok: false, erro: 'id' });
        await upd('wa_alertas', { id: b.id }, { resolvido_em: agoraIso() }); return res.json({ ok: true });
      }
      case 'clientes': {
        const L = await get('wa_clientes', {}, 'nome asc', 1000);
        const ct = await get('wa_contatos', {}, 'created_at asc', 1000);
        return res.json({ ok: true, ficha_sql: await OS.fichaPronta(), lista: L || [], contatos: (ct || []).map((c) => ({ ...c, bloqueado: !!(c.bloqueado_ate && Date.parse(c.bloqueado_ate) > Date.now()) })) });
      }
      case 'cliente_salvar': {
        const fichaNova = await OS.fichaPronta();
        const v = validarCliente(b.cliente || {}, fichaNova); if (v.erro) return res.json({ ok: false, erro: v.erro });
        const aviso = !fichaNova && ['nicho', 'inicio_contrato', 'fim_contrato', 'razao_social', 'nome_fantasia', 'endereco', 'instagram', 'email_financeiro', 'nome_responsavel', 'telefone_responsavel', 'clicksign_url', 'valor_mensal'].some((k) => b.cliente && b.cliente[k]) ? 'Os dados novos da ficha (nicho, datas, dados cadastrais) só ficam salvos depois do SQL db/2026-12-11_ficha_cliente.sql.' : null;
        const id = b.cliente && b.cliente.id;
        if (id) {
          if (!UUID.test(id)) return res.json({ ok: false, erro: 'id' });
          const antes = await um('wa_clientes', { id });
          const r = await upd('wa_clientes', { id }, { ...v.dados, updated_at: agoraIso() });
          // trocou o e-mail do responsável: todos os números revalidam
          if (antes && antes.email_responsavel !== v.dados.email_responsavel) await upd('wa_contatos', { cliente_id: id }, { verificado_em: null });
          // cadastrou/trocou a pasta do Drive: o material que estava esperando sobe agora (o resto, na rotina diária)
          let drive = null;
          if (r && DR.pastaId(r.drive_url) && (!antes || DR.pastaId(antes.drive_url) !== DR.pastaId(r.drive_url))) { try { drive = await DR.processarFila({ clienteId: id, prazo: Date.now() + 35000 }); } catch (e) { /* sem o SQL da fase B */ } }
          return res.json({ ok: true, cliente: r, drive, aviso });
        }
        if (await um('wa_clientes', { cnpj: v.dados.cnpj })) return res.json({ ok: false, erro: 'já existe um cliente com este CPF/CNPJ' });
        return res.json({ ok: true, cliente: await ins('wa_clientes', v.dados), aviso });
      }
      case 'contato_salvar': {
        const c = b.contato || {};
        const tel = normTel(c.telefone); if (!tel) return res.json({ ok: false, erro: 'telefone inválido (DDD + número)' });
        if (!UUID.test(c.cliente_id || '')) return res.json({ ok: false, erro: 'cliente' });
        const perfil = c.perfil === 'responsavel' ? 'responsavel' : 'equipe';
        const nome = txt(c.nome, 80) || null;
        const ja = await um('wa_contatos', { telefone: tel });
        if (ja) {
          const set = { cliente_id: c.cliente_id, perfil, nome, ativo: c.ativo !== false };
          if (ja.cliente_id !== c.cliente_id) set.verificado_em = null;   // mudou de cliente: confirma de novo
          return res.json({ ok: true, contato: await upd('wa_contatos', { id: ja.id }, set) });
        }
        // número cadastrado pelo admin ainda precisa confirmar o código uma vez (prova que é a pessoa certa)
        return res.json({ ok: true, contato: await ins('wa_contatos', { cliente_id: c.cliente_id, telefone: tel, perfil, nome }) });
      }
      case 'contato_acao': {
        if (!UUID.test(b.id || '')) return res.json({ ok: false, erro: 'id' });
        const ct = await um('wa_contatos', { id: b.id }); if (!ct) return res.json({ ok: false, erro: 'não encontrado' });
        if (b.tipo === 'desbloquear') { await upd('wa_contatos', { id: b.id }, { bloqueado_ate: null, tentativas_codigo: 0 }); const cv = await um('wa_conversas', { telefone: ct.telefone }); if (cv) await upd('wa_conversas', { id: cv.id }, { estado_fluxo: {} }); }
        else if (b.tipo === 'revalidar') await upd('wa_contatos', { id: b.id }, { verificado_em: null });
        else if (b.tipo === 'remover') await del('wa_contatos', { id: b.id });
        else return res.json({ ok: false, erro: 'tipo' });
        return res.json({ ok: true });
      }
      case 'asaas_buscar': {
        const cnpj = String(b.cnpj || '').replace(/\D/g, ''); if (!docValido(cnpj)) return res.json({ ok: false, erro: 'CPF ou CNPJ inválido' });
        const r = await clientePorCnpj(cnpj); return res.json(r.ok ? { ok: true, lista: r.lista } : { ok: false, erro: r.erro });
      }
      case 'cobranca': {
        if (!asaasConfigurado()) return res.json({ ok: false, erro: 'falta a variável ASAAS_API_KEY no Vercel' });
        const hoje = hojeBR();
        const r = await abertosEntre(new Date(Date.now() - 70 * 86400000).toISOString().slice(0, 10), new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
        if (!r.ok) return res.json({ ok: false, erro: 'Asaas: ' + r.erro });
        const cli = await get('wa_clientes', { 'asaas_customer_id!=': null }, null, 1000); const pc = {}; (cli || []).forEach((c) => { pc[c.asaas_customer_id] = c; });
        const out = [];
        for (const p of r.lista) {
          const c = pc[p.cliente]; if (!c) continue;
          const env = await get('wa_regua_envios', { asaas_payment_id: p.id }, 'enviado_em asc', 20);
          out.push({ id: p.id, cliente: c.nome, cliente_id: c.id, status_cliente: c.status, valor: brl(p.valor), vencimento: dataBR(p.vencimento), dias: diasDesde(p.vencimento, hoje), status: p.status, link: p.link, envios: (env || []).map((e) => ({ etapa: e.etapa, em: e.enviado_em, simulado: e.simulado, detalhe: e.detalhe })) });
        }
        out.sort((x, y) => y.dias - x.dias);
        return res.json({ ok: true, lista: out, sem_vinculo: r.lista.filter((p) => !pc[p.cliente]).length });
      }
      case 'regua_pular': {
        const id = txt(b.pagamento, 40); if (!/^pay_[A-Za-z0-9]+$/.test(id)) return res.json({ ok: false, erro: 'pagamento' });
        await ins('wa_regua_envios', { asaas_payment_id: id, etapa: 'pular', detalhe: 'pulado no admin' }, true); return res.json({ ok: true });
      }
      case 'cliente_status': {
        if (!UUID.test(b.id || '') || !['ativo', 'pausado'].includes(b.status)) return res.json({ ok: false, erro: 'dados' });
        await upd('wa_clientes', { id: b.id }, { status: b.status, pausado_por_regua: false, updated_at: agoraIso() }); return res.json({ ok: true });
      }
      case 'regua_simular': return res.json(await rodarRegua({ simularSomente: true }));
      // tipo da cobrança: mensalidade (régua normal) ou projeto (site: textos próprios, nunca pausa o cliente)
      case 'cobranca_tipo': {
        const id = txt(b.pagamento, 40); if (!/^pay_[A-Za-z0-9]+$/.test(id)) return res.json({ ok: false, erro: 'pagamento' });
        if (!['mensalidade', 'projeto', 'auto'].includes(b.tipo)) return res.json({ ok: false, erro: 'tipo' });
        try {
          const ja = await um('wa_cobranca_tipo', { asaas_payment_id: id });
          const linha = { tipo: b.tipo, atualizado_por: u, updated_at: agoraIso() };   // "auto" = volta a valer a descrição do Asaas
          if (UUID.test(b.cliente_id || '')) linha.cliente_id = b.cliente_id;
          if (ja) await upd('wa_cobranca_tipo', { asaas_payment_id: id }, linha); else await ins('wa_cobranca_tipo', { asaas_payment_id: id, ...linha });
        } catch (e) { return res.json({ ok: false, erro: 'falta rodar o SQL db/2026-12-12_cobranca_assinatura.sql no Supabase' }); }
        return res.json({ ok: true });
      }
      // quem recebe a régua de cobrança (1 por cliente; só responsável verificado)
      case 'contato_cobranca': {
        if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' });
        const ct = await um('wa_contatos', { id: b.id }); if (!ct || !ct.cliente_id) return res.json({ ok: false, erro: 'contato não encontrado' });
        if (!('recebe_cobranca' in ct)) return res.json({ ok: false, erro: 'falta rodar o SQL db/2026-12-12_cobranca_assinatura.sql no Supabase' });
        if (ct.perfil !== 'responsavel' || !ct.ativo || !ct.verificado_em) return res.json({ ok: false, erro: 'só um responsável ativo e verificado recebe a cobrança' });
        for (const o of (await get('wa_contatos', { cliente_id: ct.cliente_id, recebe_cobranca: true }, null, 10)) || []) if (o.id !== ct.id) await upd('wa_contatos', { id: o.id }, { recebe_cobranca: false });
        await upd('wa_contatos', { id: ct.id }, { recebe_cobranca: true });
        await OS.notaAdd(u, ct.cliente_id, `${ct.nome || 'Contato'} (WhatsApp final ${ct.telefone.slice(-4)}) passou a receber a régua de cobrança.`).catch(() => null);
        return res.json({ ok: true });
      }
      case 'regua_simular_cliente': {
        if (!UUID.test(String(b.id || ''))) return res.json({ ok: false, erro: 'id' });
        const c = await um('wa_clientes', { id: b.id }); if (!c) return res.json({ ok: false, erro: 'cliente não encontrado' });
        return res.json(await simularReguaCliente(c));
      }
      case 'assinaturas_simular': return res.json(await rodarAssinaturas({ simularSomente: true }));
      case 'senhas': return res.json({ ok: true, lista: ((await get('onboarding_senhas', {}, 'nicho asc', 500)) || []).filter((x) => !x.cliente_id) });
      case 'senha_salvar': {
        const s = b.senha || {}; const o = { nicho: txt(s.nicho, 60), senha: txt(s.senha, 60), url_formulario: txt(s.url_formulario, 300) || null, observacao: txt(s.observacao, 200) || null, ativo: s.ativo !== false };
        if (!o.nicho || !o.senha) return res.json({ ok: false, erro: 'nicho e senha são obrigatórios' });
        if (!urlOk(o.url_formulario)) return res.json({ ok: false, erro: 'link do formulário: use https' });
        if (s.id) { if (!UUID.test(s.id)) return res.json({ ok: false, erro: 'id' }); return res.json({ ok: true, senha: await upd('onboarding_senhas', { id: s.id }, o) }); }
        return res.json({ ok: true, senha: await ins('onboarding_senhas', o) });
      }
      case 'senha_remover': { if (!UUID.test(b.id || '')) return res.json({ ok: false, erro: 'id' }); await del('onboarding_senhas', { id: b.id }); return res.json({ ok: true }); }
      case 'config': {
        const o = {}; for (const k of CONFIG_CHAVES) o[k] = await cfg(k, null);
        return res.json({ ok: true, valores: o, padroes: { manual_ia: MANUAL_IA_PADRAO, textos_menu: MENU_PADRAO, horario: HORARIO_PADRAO, whatsapp_comercial: WHATSAPP_COMERCIAL_PADRAO, ia_pausa_quando_equipe_responde_horas: 12, proposta_whatsapp_auto: true, avisos: [], numeros_alerta: [] } });
      }
      case 'config_salvar': {
        if (!CONFIG_CHAVES.includes(b.chave)) return res.json({ ok: false, erro: 'chave' });
        const v = validarConfig(b.chave, b.valor); if (v == null) return res.json({ ok: false, erro: 'valor inválido' });
        await salvarConfig(b.chave, v); return res.json({ ok: true });
      }
      case 'templates': {
        const r = await listarTemplates();
        const meta = r.ok ? r.lista : [];
        return res.json({ ok: true, erro: r.ok ? null : r.erro, lista: TEMPLATES.map((t) => { const m = meta.find((x) => x.name === t.name); return { name: t.name, texto: t.texto, status: m ? m.status : 'não criado', categoria: m ? m.category : '', motivo: m ? m.rejected_reason : '' }; }) });
      }
      case 'templates_criar': {
        const r0 = await listarTemplates(); if (!r0.ok) return res.json({ ok: false, erro: r0.erro });
        const existentes = new Set(r0.lista.map((x) => x.name)); const out = [];
        // nomes: só estes (ex.: os 2 modelos novos do Financeiro); sem nomes, todos os que faltam (como antes)
        const so = Array.isArray(b.nomes) ? new Set(b.nomes.map((x) => String(x))) : null;
        for (const t of TEMPLATES) {
          if (so && !so.has(t.name)) continue;
          if (existentes.has(t.name)) { out.push({ name: t.name, ok: true, ja: true }); continue; }
          const r = await criarTemplate(templateParaMeta(t)); out.push({ name: t.name, ok: r.ok, erro: r.ok ? null : r.erro });
        }
        return res.json({ ok: true, resultado: out });
      }
      // status de aprovação de alguns modelos (Financeiro mostra os 2 modelos novos)
      case 'templates_status': {
        const r = await listarTemplates(); const meta = r.ok ? r.lista : [];
        const nomes = (Array.isArray(b.nomes) ? b.nomes : []).map((x) => String(x)).filter((x) => TEMPLATES.some((t) => t.name === x)).slice(0, 10);
        return res.json({ ok: true, erro: r.ok ? null : r.erro, lista: nomes.map((n) => { const m = meta.find((x) => x.name === n); return { name: n, status: m ? m.status : 'não criado', motivo: m ? m.rejected_reason : '' }; }) });
      }
      // ----- aviso do site pausado: agendado no Financeiro, sempre com confirmação na tela (nada sai sem o modelo aprovado)
      case 'site_aviso_previa': {
        const pv = await previaAvisoSite(txt(b.pagamento, 40));
        if (pv.ok && b.quando) { const ms = Date.parse(b.quando); if (Number.isFinite(ms)) pv.rodada = rodadaDe(ms); }
        return res.json(pv);
      }
      case 'site_aviso_agendar': {
        if (b.confirmar !== true) return res.json({ ok: false, erro: 'confirme na tela' });
        const q = typeof b.quando === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(b.quando) ? b.quando + (/[zZ]|[+-]\d{2}:?\d{2}$/.test(b.quando) ? '' : '-03:00') : '';
        return res.json(await agendarAvisoSite(txt(b.pagamento, 40), q, u));
      }
      case 'site_aviso_cancelar': return res.json(UUID.test(String(b.id || '')) ? await cancelarAvisoSite(b.id) : { ok: false, erro: 'id' });
      case 'site_avisos': return res.json({ ...(await listarAvisosSite()), modelo: MODELO_SITE });
      case 'teste_envio': {
        const tel = normTel(process.env.TESTE_WHATSAPP); if (!tel) return res.json({ ok: false, erro: 'falta a variável TESTE_WHATSAPP' });
        if (!waConfigurado()) return res.json({ ok: false, erro: 'faltam WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID' });
        const r = b.template ? await template(tel, 'retomar_conversa', ['isaque', 'o teste do atendimento'], { origem: 'sistema' }) : await texto(tel, 'teste do atendimento studio pulga 💫', { origem: 'sistema' });
        return res.json(r.ok ? { ok: true, simulado: !!r.simulado } : { ok: false, erro: r.erro });
      }
      default: return res.json({ ok: false, erro: 'ação desconhecida' });
    }
  } catch (e) {
    console.error('wa admin', a, e && e.message);
    if (e && e.semSql) return res.json({ ok: false, erro: 'falta rodar o SQL db/2026-11-26_studio_os.sql no Supabase', sem_sql: true });
    const m = String(e && e.message || '');
    return res.json({ ok: false, erro: /does not exist|wa_get|function/i.test(m) ? 'banco ainda não preparado (rode o SQL db/2026-11-26_whatsapp.sql)' : 'erro no servidor' });
  }
}

// ---------------- página pública /como-trabalhar.html ----------------
// devolve só o que a página mostra: as respostas da base dessas seções (ativas e que valem para todos) e a tabela dos planos
// (campos "a confirmar" saem vazios; observações e fontes internas não saem)
const COMO_SECOES = ['diaria', 'remarcar_diaria', 'diaria_adicional', 'raio', 'prazos', 'revisoes', 'aprovacao', 'enviar_material', 'recesso', 'feriados', 'horario'];
const COMO_CAMPOS = ['diarias_mes', 'horas_por_diaria', 'posts_feed_semana', 'stories', 'design', 'artes_tematicas', 'drone', 'analise_semanal', 'reuniao_mensal', 'revisoes_por_material'];
// a base está no formato do WhatsApp (*negrito*, _itálico_): na página sai o texto limpo, sem os asteriscos
const textoSite = (t) => String(t || '').replace(/(^|[\s(])\*([^*\n]+?)\*(?=$|[\s.,!?:;)👇])/gmu, '$1$2').replace(/(^|[\s(])_([^_\n]+?)_(?=$|[\s.,!?:;)])/gmu, '$1$2');
async function comoTrabalhar(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false });
  const secoes = {};
  try {
    const L = (await KB.kbTodas()).lista || [];
    for (const k of L) if (k.chave && COMO_SECOES.includes(k.chave) && k.ativo !== false && !k.encaminhar && !(Array.isArray(k.planos) && k.planos.length)) secoes[k.chave] = { tema: k.tema, resposta: textoSite(k.resposta) };
  } catch (e) { /* sem a base: a página mostra o contato */ }
  let planos = [];
  try {
    planos = (await PL.regrasTodas()).map((p) => {
      const ac = Array.isArray(p.a_confirmar) ? p.a_confirmar : [], o = { plano: p.plano, nome: p.nome };
      for (const c of COMO_CAMPOS) o[c] = ac.includes(c) ? null : (p[c] === undefined ? null : p[c]);
      o.stories_obs = ac.includes('stories') ? null : (p.stories_obs || null);   // texto dos stories (ex.: até 4 por dia)
      return o;
    });
  } catch (e) { /* sem a tabela de planos */ }
  const sup = normTel(await cfg('whatsapp_suporte', WHATSAPP_SUPORTE_PADRAO)) || WHATSAPP_SUPORTE_PADRAO;
  let horario = 'segunda a sexta, das 9h às 18h'; try { horario = await horarioTexto(); } catch (e) { /* padrão */ }
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.status(200).json({ ok: true, secoes, planos, horario, suporte: sup });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const r = (req.query || {}).r;
  if (r === 'webhook') return webhookMeta(req, res);
  if (r === 'asaas') return webhookAsaas(req, res);
  if (r === 'regua') return cronRegua(req, res);
  if (r === 'clicksign') return CS.webhook(req, res, corpoCru);
  if (r === 'como') return comoTrabalhar(req, res);
  if (r === 'admin') {
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    let b = {}; try { b = JSON.parse((await corpoCru(req)) || '{}'); } catch (e) { return res.status(400).json({ ok: false }); }
    return admin(req, res, b);
  }
  return res.status(404).json({ ok: false });
}
