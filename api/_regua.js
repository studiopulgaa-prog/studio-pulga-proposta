// api/_regua.js — régua de cobrança pelo WhatsApp (roda 1x por dia) e reação aos eventos do Asaas. Não é uma rota.
// O Asaas continua gerando a cobrança, o link, a nota e o e-mail. Aqui só saem os avisos de WhatsApp (sem duplicar com o Asaas).
// Etapas (dias corridos desde o vencimento, fuso de São Paulo): D-3, D0, D+2, D+5 (aviso de pausa), D+6 (pausa), D+10 (equipe), D+60 (alerta).
// Cobrança de PROJETO (site, entrada, aditivo ou marcada no admin): só D+2, D+5 (desenvolvimento do site pausado), D+10 e D+60,
// com textos próprios. NUNCA fala em pausa dos serviços de marketing e NUNCA pausa o cliente.
// Destinatário: 1 por cliente (wa_contatos.recebe_cobranca; sem marcação, o 1º responsável cadastrado).
import { get, um, ins, upd, agoraIso, alerta } from './_wadb.js';
import { template, ativo as waAtivo, listarTemplates, esperarEntrega } from './_wa.js';
import { abertosEntre, abertosDoCliente, pagamento, asaasConfigurado, brl, dataBR } from './_asaas.js';
import { avisarEquipe } from './_atendimento.js';
import { TEMPLATES, FATURA_BASE } from './_watextos.js';
import { referencia, quando, enviarDadosPagamento, mensagensPagamento } from './_pagdados.js';

const DIA = 86400000;
export const ETAPAS = [
  { etapa: 'D-3', de: -3, ate: -1 },
  { etapa: 'D0', de: 0, ate: 1 },
  { etapa: 'D+2', de: 2, ate: 4 },
  { etapa: 'D+5', de: 5, ate: 9 },
  { etapa: 'D+6_pausa', de: 6, ate: 9999, exige: 'D+5' },
  { etapa: 'D+10_humano', de: 10, ate: 9999 },
  { etapa: 'D+60_alerta', de: 60, ate: 9999, exige: 'D+10_humano' },
];
export const hojeBR = (ms = Date.now()) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const ymdNum = (ymd) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) / DIA;
export const diasDesde = (venc, hoje) => ymdNum(hoje) - ymdNum(String(venc).slice(0, 10));
const soma = (ymd, d) => new Date((ymdNum(ymd) + d) * DIA).toISOString().slice(0, 10);
const inicioDoDiaBR = (ymd) => new Date(Date.parse(ymd + 'T00:00:00-03:00')).toISOString();

// tipo da cobrança: marcado no admin (wa_cobranca_tipo) ou pela descrição do Asaas
export const PROJETO_DESC = /\b(site|entrada|aditivo)\b/i;
export function tipoCobranca(p, marcado) {
  if (marcado === 'projeto' || marcado === 'mensalidade') return marcado;
  return PROJETO_DESC.test(String((p && (p.descricao || p.description)) || '')) ? 'projeto' : 'mensalidade';
}
const SO_MENSALIDADE = new Set(['D-3', 'D0', 'D+6_pausa']);
export async function tiposMarcados(ids) {
  const out = {};
  if (!ids || !ids.length) return out;
  try { for (const x of (await get('wa_cobranca_tipo', {}, null, 2000)) || []) if (x.tipo !== 'auto') out[x.asaas_payment_id] = x.tipo; } catch (e) { /* sem o SQL: só pela descrição */ }
  return out;
}

// escolhe no máximo UMA etapa por pagamento por dia. feitas = {etapa: enviado_em}
export function proximaEtapa(dias, feitas, hoje, tipo = 'mensalidade') {
  if (feitas.pular) return null;
  if (Object.values(feitas).some((em) => hojeBR(Date.parse(em)) === hoje)) return null;   // já teve envio hoje
  let escolhida = null;
  for (const e of ETAPAS) {
    if (tipo === 'projeto' && SO_MENSALIDADE.has(e.etapa)) continue;
    if (dias < e.de || dias > e.ate || feitas[e.etapa]) continue;
    if (e.exige && !feitas[e.exige]) continue;   // D+5 nunca é pulado antes da pausa
    escolhida = e;
  }
  // D+5 pendente tem prioridade sobre pausa/alertas (o aviso precisa vir antes)
  if (dias >= 5 && dias <= 9 && !feitas['D+5'] && !feitas['D+6_pausa']) return ETAPAS.find((x) => x.etapa === 'D+5');
  return escolhida;
}

export function varsDe(etapa, { nome, p, cli, tipo = 'mensalidade' }) {
  const venc = dataBR(p.vencimento), valor = brl(p.valor), link = p.link || 'https://www.asaas.com';
  if (tipo === 'projeto') {
    if (etapa === 'D+2') return ['site_pagamento_nao_identificado', [nome, valor, venc, link]];
    if (etapa === 'D+5') return ['site_aviso_pausa', [nome, valor, link]];
    return [null, []];
  }
  const clausula = cli.clausula_atraso ? `conforme a cláusula ${cli.clausula_atraso} do contrato` : 'conforme o contrato';
  switch (etapa) {
    case 'D-3': return ['lembrete_vencimento', [nome, venc, valor, link]];
    case 'D0': return ['cobranca_hoje', [nome, valor, link]];
    case 'D+2': return ['pagamento_nao_identificado', [nome, venc, valor, link]];
    case 'D+5': return ['aviso_atraso_pausa', [nome, venc, valor, clausula, link]];
    case 'D+6_pausa': return ['servicos_pausados', [nome, venc, link]];
    default: return [null, []];
  }
}
// ---- versão _v2 (formatação nova): só depois que a Meta aprovar o modelo; até lá, a versão atual
let cacheStatus = { em: 0, mapa: null };
export async function statusModelos() {
  if (cacheStatus.mapa && Date.now() - cacheStatus.em < 10 * 60000) return cacheStatus.mapa;
  const r = await listarTemplates().catch(() => ({ ok: false }));
  const mapa = {}; if (r && r.ok) for (const t of r.lista || []) mapa[t.name] = t.status;
  cacheStatus = { em: Date.now(), mapa };
  return mapa;
}
export const _limparCacheStatus = () => { cacheStatus = { em: 0, mapa: null }; };
const capital = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
// variáveis da versão _v2 de cada modelo (null se não houver _v2)
export function varsV2(nomeV1, { nome, p, cli, hoje, pagoEm, frase }) {
  const valor = brl(p.valor), ref = referencia(p), q = quando(p.vencimento, hoje);
  const clausula = cli && cli.clausula_atraso ? `conforme a cláusula ${cli.clausula_atraso} do contrato` : 'conforme o contrato';
  switch (nomeV1) {
    case 'lembrete_vencimento': case 'cobranca_hoje': case 'pagamento_nao_identificado': case 'servicos_pausados': return [nome, ref, valor, q];
    case 'aviso_atraso_pausa': return [nome, ref, valor, q, capital(clausula)];
    case 'pagamento_confirmado': return [nome, valor, dataBR(pagoEm || hoje), capital(frase || 'tudo em dia por aqui.')];
    case 'site_pagamento_nao_identificado': case 'site_aviso_pausa': return [nome, valor, q];
    case 'site_pagamento_confirmado': return [nome, valor, dataBR(pagoEm || hoje)];
    default: return null;
  }
}
// sufixo do botão "Ver fatura" (https://www.asaas.com/i/<sufixo>); sem link nesse formato, a _v2 não serve
export const sufixoFatura = (link) => (String(link || '').startsWith(FATURA_BASE) ? String(link).slice(FATURA_BASE.length).split(/[?#]/)[0] : null);
// escolhe o modelo: _v2 aprovado (e com o link certo) ou o atual
export async function escolherModelo(nomeV1, ctx) {
  const v2 = TEMPLATES.find((t) => t.v2de === nomeV1);
  if (!v2) return { nome: nomeV1, v2: false };
  const st = (await statusModelos())[v2.name];
  if (st !== 'APPROVED') return { nome: nomeV1, v2: false, motivo: st ? 'v2 ' + String(st).toLowerCase() : 'v2 não criada' };
  const vars = varsV2(nomeV1, ctx);
  if (!vars) return { nome: nomeV1, v2: false };
  if (v2.pagamento) {
    const suf = sufixoFatura(ctx.p && ctx.p.link);
    if (!suf) return { nome: nomeV1, v2: false, motivo: 'link da fatura fora do padrão' };
    return { nome: v2.name, v2: true, vars, botaoUrl: suf, respostaRapida: 'pgdados:' + ctx.p.id, pagamento: true };
  }
  return { nome: v2.name, v2: true, vars };
}
// a janela de 24 h do WhatsApp está aberta? (o cliente mandou mensagem nas últimas 24 h)
async function janelaAberta(tel) {
  const L = await get('wa_mensagens', { telefone: tel, direcao: 'in', 'created_at>=': new Date(Date.now() - 23.5 * 3600000).toISOString() }, 'created_at desc', 1).catch(() => []);
  return !!(L && L.length);
}
const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || 'tudo bem';

async function responsaveis(clienteId) {
  const L = (await get('wa_contatos', { cliente_id: clienteId, perfil: 'responsavel', ativo: true, 'verificado_em!=': null }, 'created_at asc', 10)) || [];
  // empate no horário de cadastro (cadastro em lote): desempata pelo nome, para o "1º responsável" ser sempre o mesmo
  return L.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR') || String(a.telefone).localeCompare(String(b.telefone)));
}
// quem recebe a cobrança: o marcado (recebe_cobranca) ou o 1º responsável cadastrado. Sempre no máximo 1.
export async function destinatarioCobranca(clienteId) {
  const L = await responsaveis(clienteId);
  return L.find((c) => c.recebe_cobranca) || L[0] || null;
}
async function conversaDe(tel) {
  return (await um('wa_conversas', { telefone: tel })) || (await ins('wa_conversas', { telefone: tel }, true)) || (await um('wa_conversas', { telefone: tel }));
}
// ctx = { p, hoje, pagoEm, frase } para montar a versão _v2 (se aprovada)
async function mandarTemplate(cli, nomeTpl, vars, ctx = null) {
  const d = await destinatarioCobranca(cli.id), rs = d ? [d] : [];
  const out = [];
  for (const c of rs) {
    const conv = await conversaDe(c.telefone);
    const nome = primeiroNome(c.nome || cli.nome_contato || cli.nome);
    const esc = ctx ? await escolherModelo(nomeTpl, { ...ctx, nome, cli }) : { nome: nomeTpl, v2: false };
    const v = esc.v2 ? esc.vars : vars.slice(); v[0] = nome;
    const op = { origem: 'regua', conversa_id: conv && conv.id };
    if (esc.botaoUrl) op.botaoUrl = esc.botaoUrl;
    if (esc.respostaRapida) op.respostaRapida = esc.respostaRapida;
    const r = await template(c.telefone, esc.nome, v, op);
    out.push(r);
    // dados de pagamento em mensagens separadas: só se a janela de 24 h estiver aberta (senão, o cliente toca em "Pix e boleto")
    if (r && r.ok && esc.pagamento && ctx && ctx.p && (await janelaAberta(c.telefone))) {
      await esperarEntrega(r);
      await enviarDadosPagamento(c.telefone, ctx.p, op);
    }
  }
  return { n: rs.length, resultados: out };
}

export async function rodarRegua({ agora = Date.now(), simularSomente = false } = {}) {
  if (!asaasConfigurado()) return { ok: false, motivo: 'falta ASAAS_API_KEY' };
  const hoje = hojeBR(agora);
  const r = await abertosEntre(soma(hoje, -65), soma(hoje, 3));
  if (!r.ok) return { ok: false, motivo: 'asaas: ' + r.erro };
  const clientes = await get('wa_clientes', { 'asaas_customer_id!=': null, 'status!=': 'encerrado' }, null, 1000);
  const porCustomer = {}; (clientes || []).forEach((c) => { porCustomer[c.asaas_customer_id] = c; });
  const relatorio = [];
  const marcados = await tiposMarcados(r.lista.map((p) => p.id));
  for (const p of r.lista) {
    const cli = porCustomer[p.cliente];
    if (!cli) continue;
    const dias = diasDesde(p.vencimento, hoje);
    const tipo = tipoCobranca(p, marcados[p.id]);
    const envios = await get('wa_regua_envios', { asaas_payment_id: p.id }, null, 20);
    const feitas = {}; (envios || []).forEach((e) => { feitas[e.etapa] = e.enviado_em; });
    const e = proximaEtapa(dias, feitas, hoje, tipo);
    if (!e) continue;
    if (e.etapa === 'D+6_pausa' && feitas['D+5'] && Date.parse(feitas['D+5']) >= Date.parse(inicioDoDiaBR(hoje))) continue;
    relatorio.push({ cliente: cli.nome, pagamento: p.id, dias, etapa: e.etapa, tipo });
    if (simularSomente) continue;
    // confere de novo no Asaas antes de qualquer aviso de atraso
    if (dias >= 2) { const pr = await pagamento(p.id); if (!pr.ok || !['PENDING', 'OVERDUE'].includes(pr.p.status)) continue; }
    // "reserva" a etapa (UNIQUE): se outra execução já fez, não repete
    const reserva = await ins('wa_regua_envios', { asaas_payment_id: p.id, cliente_id: cli.id, etapa: e.etapa, simulado: !waAtivo() }, true);
    if (!reserva) continue;
    try {
      if (e.etapa === 'D+10_humano') {
        const qual = tipo === 'projeto' ? ' (cobrança de projeto/site)' : '';
        await alerta('d10', { cliente_id: cli.id, resumo: `10 dias de atraso${qual} (${brl(p.valor)}, venc. ${dataBR(p.vencimento)}): régua parou, decisão da equipe` });
        const dest = await destinatarioCobranca(cli.id);
        if (dest) { const conv = await conversaDe(dest.telefone); if (conv) await upd('wa_conversas', { id: conv.id }, { modo: 'humano', humano_desde: agoraIso(), humano_ate: new Date(Date.now() + 7 * DIA).toISOString() }); }
        await avisarEquipe(`10 dias de atraso${qual}: ${brl(p.valor)} vencido em ${dataBR(p.vencimento)}. a régua parou`, cli.nome);
        continue;
      }
      if (e.etapa === 'D+60_alerta') {
        await alerta('d60', { cliente_id: cli.id, resumo: `60 dias de atraso: o contrato permite rescisão com notificação formal (decisão só da equipe)` });
        continue;
      }
      if (e.etapa === 'D+6_pausa' && tipo === 'projeto') continue;   // nunca acontece (projeto não tem D+6); proteção extra
      if (e.etapa === 'D+6_pausa') {
        if (!cli.pausa_automatica) { await alerta('pausa', { cliente_id: cli.id, resumo: 'atraso de 6 dias; pausa automática desligada para este cliente (nada foi enviado)' }); await upd('wa_regua_envios', { id: reserva.id }, { detalhe: 'pausa_automatica_off' }); continue; }
        await upd('wa_clientes', { id: cli.id }, { status: 'pausado', pausado_por_regua: true, updated_at: agoraIso() });
        await alerta('pausa', { cliente_id: cli.id, resumo: `serviços pausados por atraso (${brl(p.valor)}, venc. ${dataBR(p.vencimento)})` });
        await avisarEquipe(`serviços PAUSADOS por atraso: ${brl(p.valor)} vencido em ${dataBR(p.vencimento)}`, cli.nome);
      }
      const [tpl, vars] = varsDe(e.etapa, { nome: '', p, cli, tipo });
      if (!tpl) { await upd('wa_regua_envios', { id: reserva.id }, { detalhe: 'sem_texto_' + tipo }); continue; }
      const env = await mandarTemplate(cli, tpl, vars, { p, hoje });
      if (!env.n) {
        await upd('wa_regua_envios', { id: reserva.id }, { detalhe: 'sem_responsavel_verificado' });
        if (['D+5', 'D+6_pausa'].includes(e.etapa)) await avisarEquipe(`etapa ${e.etapa} da cobrança sem WhatsApp de responsável verificado (só o e-mail do Asaas foi)`, cli.nome);
      } else await upd('wa_regua_envios', { id: reserva.id }, { detalhe: env.resultados.map((x) => (x.ok ? (x.simulado ? 'simulado' : 'ok') : 'erro')).join(',') });
    } catch (err) {
      console.error('regua', e.etapa, err && err.message);
      await upd('wa_regua_envios', { id: reserva.id }, { detalhe: 'erro: ' + String(err && err.message).slice(0, 120) });
    }
  }
  return { ok: true, hoje, modo: waAtivo() ? 'envio' : 'simulacao', etapas: relatorio };
}

// ---- eventos do Asaas (webhook)
export async function eventoAsaas(ev) {
  const p = ev && ev.payment;
  if (!p || !p.id || !p.customer) return { ok: true, ignorado: true };
  const cli = await um('wa_clientes', { asaas_customer_id: p.customer });
  if (!cli) return { ok: true, sem_cliente: true };
  if (['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED_IN_CASH'].includes(ev.event)) {
    const reserva = await ins('wa_regua_envios', { asaas_payment_id: p.id, cliente_id: cli.id, etapa: 'pago', simulado: !waAtivo() }, true);
    if (!reserva) return { ok: true, repetido: true };
    const tipo = tipoCobranca(p, (await tiposMarcados([p.id]))[p.id]);
    if (tipo === 'projeto') {   // site: texto próprio, não mexe no status do cliente (projeto nunca pausa)
      const envios = await get('wa_regua_envios', { asaas_payment_id: p.id }, null, 20);
      if ((envios || []).some((x) => ['D+2', 'D+5', 'D+10_humano'].includes(x.etapa))) await mandarTemplate(cli, 'site_pagamento_confirmado', ['', brl(p.value)], { p: { id: p.id, valor: p.value, vencimento: p.dueDate }, hoje: hojeBR(), pagoEm: p.paymentDate || p.clientPaymentDate || hojeBR() });
      return { ok: true, pago: true, tipo };
    }
    let voltou = false;
    if (cli.status === 'pausado' && cli.pausado_por_regua) {
      const ab = await abertosDoCliente(cli.asaas_customer_id);
      const aindaAtrasado = ab.ok && ab.lista.some((x) => x.status === 'OVERDUE' && x.id !== p.id);
      if (!aindaAtrasado) {
        await upd('wa_clientes', { id: cli.id }, { status: 'ativo', pausado_por_regua: false, updated_at: agoraIso() });
        voltou = true;
        await avisarEquipe(`pagamento recebido: serviços reativados (${brl(p.value)})`, cli.nome);
      }
    }
    const envios = await get('wa_regua_envios', { asaas_payment_id: p.id }, null, 20);
    const teveCobranca = (envios || []).some((x) => ['D+2', 'D+5', 'D+6_pausa', 'D+10_humano'].includes(x.etapa));
    if (voltou || teveCobranca) {
      const frase = voltou ? 'os serviços já voltaram com tudo.' : 'tudo em dia por aqui.';
      await mandarTemplate(cli, 'pagamento_confirmado', ['', brl(p.value), frase], { p: { id: p.id, valor: p.value, vencimento: p.dueDate }, hoje: hojeBR(), pagoEm: p.paymentDate || p.clientPaymentDate || hojeBR(), frase });
    }
    return { ok: true, pago: true, reativado: voltou };
  }
  return { ok: true };
}

// ---- admin: simulação da régua de UM cliente (nada é enviado). Mostra, por cobrança em aberto, o tipo, quem recebe e o texto de cada etapa.
export function textoDoModelo(nome, vars) {
  const t = (TEMPLATES.find((x) => x.name === nome) || {}).texto || '';
  return t.replace(/\{\{(\d+)\}\}/g, (m, i) => (vars[Number(i) - 1] == null ? m : String(vars[Number(i) - 1])));
}
// texto da versão _v2 (o que vai sair quando a Meta aprovar) + mensagens de pagamento que vão logo depois
function simV2(nomeV1, ctx) {
  const t = TEMPLATES.find((x) => x.v2de === nomeV1); if (!t) return null;
  const vars = varsV2(nomeV1, ctx); if (!vars) return null;
  return { modelo: t.name, texto: textoDoModelo(t.name, vars), botoes: t.pagamento ? ['Ver fatura', 'Pix e boleto'] : [], pagamento: t.pagamento ? mensagensPagamento({ pix: ctx.pix || '(código pix copia e cola da cobrança)', linha: ctx.linha || '(linha digitável do boleto)', link: ctx.p.link }) : [] };
}
export async function simularReguaCliente(cli, { lista = null, hoje = hojeBR(), dados = {} } = {}) {
  let ab = lista;
  if (!ab) {
    if (!asaasConfigurado()) return { ok: false, erro: 'falta ASAAS_API_KEY' };
    if (!cli.asaas_customer_id) return { ok: false, erro: 'cliente sem vínculo com o Asaas' };
    const r = await abertosDoCliente(cli.asaas_customer_id); if (!r.ok) return { ok: false, erro: 'Asaas: ' + r.erro };
    ab = r.lista;
  }
  const d = await destinatarioCobranca(cli.id);
  const nome = primeiroNome((d && d.nome) || cli.nome_contato || cli.nome);
  const marcados = await tiposMarcados(ab.map((p) => p.id));
  const cobrancas = ab.map((p) => {
    const tipo = tipoCobranca(p, marcados[p.id]);
    const etapas = ETAPAS.filter((e) => !(tipo === 'projeto' && SO_MENSALIDADE.has(e.etapa))).map((e) => {
      if (e.etapa === 'D+10_humano') return { etapa: e.etapa, texto: '(sem mensagem: a conversa passa para a equipe e sai um alerta)' };
      if (e.etapa === 'D+60_alerta') return { etapa: e.etapa, texto: '(sem mensagem: alerta para a equipe)' };
      const [tpl, vars] = varsDe(e.etapa, { nome, p, cli, tipo });
      const extra = e.etapa === 'D+6_pausa' ? (cli.pausa_automatica ? ' + o cliente fica PAUSADO' : ' (pausa automática desligada: só alerta, nada é enviado)') : '';
      // dia da etapa (para o "em X dias / X dias de atraso" da _v2)
      const diaEtapa = soma(String(p.vencimento).slice(0, 10), e.de);
      const novo = tpl ? simV2(tpl, { nome, p, cli, hoje: diaEtapa, ...(dados[p.id] || {}) }) : null;
      return { etapa: e.etapa, modelo: tpl, texto: tpl ? textoDoModelo(tpl, vars) + extra : '', novo };
    });
    const pago = tipo === 'projeto' ? textoDoModelo('site_pagamento_confirmado', [nome, brl(p.valor)]) : textoDoModelo('pagamento_confirmado', [nome, brl(p.valor), 'tudo em dia por aqui.']);
    const pagoNovo = simV2(tipo === 'projeto' ? 'site_pagamento_confirmado' : 'pagamento_confirmado', { nome, p, cli, hoje, frase: 'tudo em dia por aqui.' });
    return { id: p.id, descricao: p.descricao || '', valor: brl(p.valor), vencimento: dataBR(p.vencimento), tipo, tipo_origem: marcados[p.id] ? 'marcado no admin' : 'pela descrição', etapas, pago, pago_novo: pagoNovo };
  });
  return { ok: true, cliente: cli.nome, destinatario: d ? { nome: d.nome, final: String(d.telefone).slice(-4), marcado: !!d.recebe_cobranca } : null, cobrancas };
}
