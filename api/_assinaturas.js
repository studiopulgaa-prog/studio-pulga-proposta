// api/_assinaturas.js — lembrete de assinatura pendente na Clicksign (contrato ou aditivo). Não é uma rota.
// - Roda no cron diário (junto com a régua). Procura envelopes "running" na Clicksign; o cliente é achado pelo e-mail do
//   signatário (e-mail do responsável no cadastro ou e-mail de um responsável em wa_contatos).
// - A API 3.0 da Clicksign não devolve o link de assinatura: o WhatsApp avisa que o link está no e-mail e pedimos para a
//   Clicksign reenviar o e-mail ao signatário (POST .../signers/{id}/notifications).
// - Lembrete a cada 3 dias úteis (segunda a sexta), no máximo 5; depois, 1 alerta para a equipe. A "próxima conversa" do
//   responsável também avisa (api/_atendimento.js → avisoAssinatura).
import { get, um, ins, upd, agoraIso, alerta } from './_wadb.js';
import { template } from './_wa.js';
import { tokenConfigurado, csListar, csNotificarSignatario, STUDIO_EMAIL } from './_clicksign.js';
import { avisarEquipe } from './_atendimento.js';
import { destinatarioCobranca, statusModelos } from './_regua.js';

export const MAX_LEMBRETES = 5, INTERVALO_UTEIS = 3;
const DIA = 86400000;
const ymdBR = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
// dias úteis (seg a sex) depois de `desde` até `agora` (o dia de `desde` não conta)
export function diasUteisDesde(desde, agora = Date.now()) {
  if (!desde) return Infinity;
  const ini = Date.parse(ymdBR(Date.parse(desde)) + 'T12:00:00Z'), fim = Date.parse(ymdBR(agora) + 'T12:00:00Z');
  let n = 0;
  for (let t = ini + DIA; t <= fim; t += DIA) { const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) n++; }
  return n;
}
const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || 'tudo bem';
// procura e-mails em qualquer lugar do evento (o formato do evento "sign" varia)
function emailsDe(o, out = new Set(), prof = 0) {
  if (!o || prof > 5) return out;
  if (typeof o === 'string') { if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o)) out.add(o.toLowerCase()); return out; }
  if (typeof o === 'object') for (const v of Object.values(o)) emailsDe(v, out, prof + 1);
  return out;
}
const tipoDoc = (nomes) => (nomes.some((n) => /aditivo/i.test(n)) ? 'aditivo' : 'contrato');

// quem recebe o lembrete: o responsável com o e-mail do signatário; senão, quem recebe a cobrança
async function destinatario(cli, email) {
  const L = (await get('wa_contatos', { cliente_id: cli.id, perfil: 'responsavel', ativo: true, 'verificado_em!=': null }, 'created_at asc', 10)) || [];
  return L.find((c) => email && String(c.email || '').toLowerCase() === email) || (await destinatarioCobranca(cli.id));
}

export async function rodarAssinaturas({ agora = Date.now(), simularSomente = false, prazo = Date.now() + 50000 } = {}) {
  if (!tokenConfigurado()) return { ok: false, motivo: 'falta CLICKSIGN_TOKEN' };
  try { await get('wa_assinaturas', {}, null, 1); } catch (e) { return { ok: false, motivo: 'falta rodar o SQL db/2026-12-12_cobranca_assinatura.sql' }; }
  const tempo = () => Date.now() < prazo;
  const clientes = (await get('wa_clientes', { 'status!=': 'encerrado' }, null, 1000)) || [];
  const porId = {}; clientes.forEach((c) => { porId[c.id] = c; });
  const porEmail = {};
  clientes.forEach((c) => { if (c.email_responsavel) porEmail[String(c.email_responsavel).toLowerCase()] = c.id; });
  for (const ct of (await get('wa_contatos', { perfil: 'responsavel', ativo: true }, null, 2000)) || []) if (ct.email && ct.cliente_id && porId[ct.cliente_id]) porEmail[String(ct.email).toLowerCase()] = ct.cliente_id;

  const envs = []; let completo = true;
  for (let pg = 1; pg <= 5; pg++) {
    const r = await csListar(`/envelopes?filter[status]=running&page[size]=50&page[number]=${pg}`);
    if (!r.ok) { if (pg === 1) return { ok: false, motivo: 'Clicksign: ' + r.erro }; completo = false; break; }
    envs.push(...r.lista); if (r.lista.length < 50) break;
    if (pg === 5) completo = false;
  }
  const relatorio = [], vistos = new Set();
  for (const env of envs) {
    if (!tempo()) { completo = false; break; }
    const S = await csListar(`/envelopes/${encodeURIComponent(env.id)}/signers`); if (!S.ok) { completo = false; continue; }
    const sg = S.lista.map((x) => ({ id: x.id, email: String((x.attributes && x.attributes.email) || '').toLowerCase() })).find((x) => x.email && !STUDIO_EMAIL.test(x.email) && porEmail[x.email]);
    if (!sg) continue;
    const cli = porId[porEmail[sg.email]];
    vistos.add(env.id);
    const ev = await csListar(`/envelopes/${encodeURIComponent(env.id)}/events?filter[name]=sign`);
    const assinou = ev.ok && ev.lista.some((e) => (!e.attributes || !e.attributes.name || e.attributes.name === 'sign') && emailsDe(e.attributes || e).has(sg.email));
    let linha = await um('wa_assinaturas', { envelope_id: env.id });
    if (assinou) {
      if (linha && linha.status === 'pendente' && !simularSomente) await upd('wa_assinaturas', { envelope_id: env.id }, { status: 'assinado', updated_at: agoraIso() });
      relatorio.push({ cliente: cli.nome, envelope: env.id, acao: 'já assinou (aguardando os outros)' });
      continue;
    }
    const D = await csListar(`/envelopes/${encodeURIComponent(env.id)}/documents`);
    const documento = tipoDoc([(env.attributes && env.attributes.name) || '', ...((D.ok ? D.lista : []).map((d) => (d.attributes && d.attributes.filename) || ''))]);
    if (!linha) {
      if (simularSomente) { relatorio.push({ cliente: cli.nome, envelope: env.id, documento, acao: 'novo: primeiro lembrete em ' + INTERVALO_UTEIS + ' dias úteis' }); continue; }
      linha = await ins('wa_assinaturas', { envelope_id: env.id, cliente_id: cli.id, documento, signer_id: sg.id, signer_email: sg.email }, true) || await um('wa_assinaturas', { envelope_id: env.id });
      if (!linha) continue;
    }
    if (linha.status !== 'pendente') continue;
    const base = [linha.ultimo_lembrete_em, linha.conversa_avisada_em, linha.created_at].filter(Boolean).sort().pop();
    const uteis = diasUteisDesde(base, agora);
    if (linha.lembretes >= MAX_LEMBRETES) {
      if (!linha.alerta_em && uteis >= INTERVALO_UTEIS) {
        relatorio.push({ cliente: cli.nome, envelope: env.id, documento, acao: 'alerta para a equipe (5 lembretes sem assinar)' });
        if (simularSomente) continue;
        await upd('wa_assinaturas', { envelope_id: env.id }, { alerta_em: agoraIso(), updated_at: agoraIso() });
        await alerta('assinatura', { cliente_id: cli.id, resumo: `${documento} na Clicksign sem assinatura depois de ${MAX_LEMBRETES} lembretes` });
        await avisarEquipe(`${documento} na Clicksign continua sem assinatura depois de ${MAX_LEMBRETES} lembretes`, cli.nome, { plano: cli.plano });
      }
      continue;
    }
    if (uteis < INTERVALO_UTEIS) { relatorio.push({ cliente: cli.nome, envelope: env.id, documento, acao: `aguardando (${uteis} de ${INTERVALO_UTEIS} dias úteis)` }); continue; }
    const n = linha.lembretes + 1;
    relatorio.push({ cliente: cli.nome, envelope: env.id, documento, acao: `lembrete ${n}/${MAX_LEMBRETES}` });
    if (simularSomente) continue;
    // "reserva" o lembrete antes de enviar (evita duplicar se o cron rodar 2x)
    await upd('wa_assinaturas', { envelope_id: env.id }, { lembretes: n, ultimo_lembrete_em: agoraIso(), updated_at: agoraIso() });
    const d = await destinatario(cli, sg.email);
    if (d) {
      const conv = (await um('wa_conversas', { telefone: d.telefone })) || (await ins('wa_conversas', { telefone: d.telefone }, true));
      // versão _v2 (formatada) só depois que a Meta aprovar
      const modelo = (await statusModelos())['lembrete_assinatura_v2'] === 'APPROVED' ? 'lembrete_assinatura_v2' : 'lembrete_assinatura';
      await template(d.telefone, modelo, [primeiroNome(d.nome || cli.nome_contato || cli.nome), documento], { origem: 'sistema', conversa_id: conv && conv.id });
    }
    const nt = await csNotificarSignatario(env.id, sg.id, null);
    if (!nt.ok) console.error('clicksign notificar', nt.erro);
  }
  // pendentes que sumiram da lista de "running": envelope finalizado ou cancelado
  if (completo && !simularSomente) {
    for (const l of (await get('wa_assinaturas', { status: 'pendente' }, null, 500)) || []) if (!vistos.has(l.envelope_id)) await upd('wa_assinaturas', { envelope_id: l.envelope_id }, { status: 'encerrado', updated_at: agoraIso() });
  }
  return { ok: true, envelopes: envs.length, relatorio };
}
