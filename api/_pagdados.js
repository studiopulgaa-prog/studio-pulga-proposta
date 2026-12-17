// api/_pagdados.js — dados de pagamento em mensagens SEPARADAS (o cliente toca e copia só o código). Não é uma rota.
// Ordem: Pix (título + código sozinho), boleto (título + linha digitável sozinha), fatura completa (link).
// Só manda os meios que existirem naquela cobrança.
import { texto, esperarEntrega } from './_wa.js';
import { pixCopiaCola, linhaDigitavel, brl, dataBR } from './_asaas.js';

export async function dadosPagamento(p) {
  const [pix, linha] = await Promise.all([pixCopiaCola(p.id).catch(() => null), linhaDigitavel(p.id).catch(() => null)]);
  return { pix: pix || null, linha: linha || null, link: p.link || null };
}
// lista de mensagens (texto exato), na ordem. Também usada no simulador da régua.
export function mensagensPagamento({ pix, linha, link }) {
  const L = [];
  if (pix) L.push('🔑 *Pix copia e cola*', pix);
  if (linha) L.push('🧾 *Linha digitável do boleto*', linha);
  if (link) L.push('🔗 *Fatura completa:*\n' + link);
  return L;
}
export async function enviarDadosPagamento(tel, p, op = {}, dados = null) {
  const d = dados || (await dadosPagamento(p));
  const L = mensagensPagamento(d);
  let r = null;
  for (const m of L) { if (r) await esperarEntrega(r); r = await texto(tel, m, op); if (!r || !r.ok) break; }
  return { n: L.length, ...d };
}
// resumo de UMA cobrança em blocos (usado no Financeiro do menu)
export function resumoCobranca(p, hojeYmd) {
  const atraso = p.status === 'OVERDUE';
  const ref = referencia(p);
  return [
    (atraso ? '🔴 *Pagamento em atraso*' : '⏰ *Pagamento em aberto*'),
    '',
    `📌 *Referência:* ${ref}`,
    `💰 *Valor:* ${brl(p.valor)}`,
    `📅 *${atraso ? 'Venceu em' : 'Vencimento'}:* ${quando(p.vencimento, hojeYmd)}`,
    `⚠️ *Status:* ${atraso ? 'em aberto' : 'pendente'}`,
  ].join('\n');
}
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function referencia(p) {
  const d = String((p && (p.descricao || p.description)) || '').replace(/\s+/g, ' ').trim();
  if (d) return d.length > 60 ? d.slice(0, 57) + '...' : d;
  const m = /^(\d{4})-(\d{2})/.exec(String(p && p.vencimento || ''));
  return m ? `mensalidade de ${MESES[+m[2] - 1]}/${m[1]}` : 'mensalidade';
}
const DIA = 86400000;
const ymdN = (y) => Date.UTC(+y.slice(0, 4), +y.slice(5, 7) - 1, +y.slice(8, 10)) / DIA;
// "10/12 (em 3 dias)", "16/12 (hoje)", "10/12 (2 dias de atraso)"
export function quando(venc, hojeYmd) {
  const v = String(venc || '').slice(0, 10), base = dataBR(v);
  if (!hojeYmd || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return base;
  const d = ymdN(hojeYmd) - ymdN(v);
  if (d === 0) return base + ' (hoje)';
  if (d < 0) return base + (d === -1 ? ' (amanhã)' : ` (em ${-d} dias)`);
  return base + (d === 1 ? ' (1 dia de atraso)' : ` (${d} dias de atraso)`);
}
