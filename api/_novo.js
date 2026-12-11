// api/_novo.js — cliente novo vindo da proposta fechada (parte 3). Não é uma rota.
// Checklist de cadastro (os_pendencias), consulta de CNPJ (BrasilAPI, no servidor), "Criar no Asaas" com confirmação
// e senha temporária do onboarding (6 caracteres, 7 dias, 1 uso).
import crypto from 'crypto';
import { get, um, ins, upd, agoraIso } from './_wadb.js';
import { asaasConfigurado, clientePorCnpj, criarClienteAsaas, assinaturasAtivas, criarAssinatura, brl } from './_asaas.js';
import { NOMES } from './_planos.js';

export const PEND = [
  ['asaas', 'Cadastrar cliente e assinatura no Asaas'],
  ['conta_azul', 'Cadastrar contrato no Conta Azul'],
  ['clicksign', 'Enviar contrato na Clicksign'],
  ['onboarding', 'Enviar onboarding'],
  ['grupo', 'Criar grupo/Trello'],
];
const PEND_TIPOS = PEND.map((x) => x[0]);
const SO_ISAQUE_PEND = ['asaas', 'conta_azul'];   // financeiro: só o Isaque marca
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// a tabela existe? (antes do SQL da parte 3 tudo aqui responde "falta o SQL")
let pronto = { t: 0, v: false };
export async function pendPronto() {
  if (Date.now() - pronto.t < 60000) return pronto.v;
  try { await get('os_pendencias', {}, null, 1); pronto = { t: Date.now(), v: true }; } catch (e) { pronto = { t: Date.now(), v: false }; }
  return pronto.v;
}
const SQL_FALTA = { ok: false, erro: 'falta rodar o SQL db/2026-12-11_novo_cliente.sql no Supabase', sem_sql: true };

export async function criarPendencias(clienteId) {
  if (!(await pendPronto())) return false;
  for (const tipo of PEND_TIPOS) { try { await ins('os_pendencias', { cliente_id: clienteId, tipo }, true); } catch (e) { /* já existe */ } }
  return true;
}
const rot = (tipo) => (PEND.find((x) => x[0] === tipo) || [, tipo])[1];
export async function pendenciasDe(clienteId) {
  if (!(await pendPronto())) return null;
  const L = (await get('os_pendencias', { cliente_id: clienteId }, 'created_at asc', 20)) || [];
  if (!L.length) return null;
  return PEND_TIPOS.map((t) => L.find((x) => x.tipo === t)).filter(Boolean).map((x) => ({ tipo: x.tipo, texto: rot(x.tipo), feito_em: x.feito_em, feito_por: x.feito_por }));
}
// Início: clientes com itens em aberto
export async function pendenciasAbertas() {
  if (!(await pendPronto())) return { ok: true, lista: [], sem_sql: true };
  const L = (await get('os_pendencias', { feito_em: null }, 'created_at asc', 500)) || [];
  const por = {};
  for (const x of L) (por[x.cliente_id] = por[x.cliente_id] || []).push(x.tipo);
  const out = [];
  for (const id of Object.keys(por).slice(0, 30)) {
    const c = await um('wa_clientes', { id }); if (!c || c.status === 'encerrado') continue;
    out.push({ cliente_id: id, nome: c.nome, rascunho: c.status === 'rascunho', faltam: PEND_TIPOS.filter((t) => por[id].includes(t)).map(rot) });
  }
  return { ok: true, lista: out };
}
export async function pendMarcar(u, clienteId, tipo, feito, quem, soSeExistir = false) {
  if (!UUID.test(String(clienteId || '')) || !PEND_TIPOS.includes(tipo)) return { ok: false, erro: 'item inválido' };
  if (u === 'ju' && SO_ISAQUE_PEND.includes(tipo)) return { ok: false, erro: 'só o Isaque marca este item' };
  if (!(await pendPronto())) return SQL_FALTA;
  const set = feito ? { feito_em: agoraIso(), feito_por: quem || u } : { feito_em: null, feito_por: null };
  let r = await upd('os_pendencias', { cliente_id: clienteId, tipo }, set);
  if (!r && soSeExistir) return { ok: true, item: null };
  if (!r) r = await ins('os_pendencias', { cliente_id: clienteId, tipo, ...set });
  return { ok: true, item: r };
}

// ---------- CNPJ na BrasilAPI (servidor) ----------
export async function consultarCnpj(cnpj) {
  const d = String(cnpj || '').replace(/\D/g, ''); if (d.length === 11) return { ok: false, erro: 'a busca na Receita é só para CNPJ; com CPF, preencha à mão' };
  if (d.length !== 14) return { ok: false, erro: 'CNPJ inválido' };
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 9000);
  try {
    const r = await fetch('https://brasilapi.com.br/api/cnpj/v1/' + d, { signal: ctrl.signal, headers: { 'User-Agent': 'studio-pulga-os' } });
    if (r.status === 404) return { ok: false, erro: 'CNPJ não encontrado na Receita' };
    if (!r.ok) return { ok: false, erro: 'consulta indisponível agora (HTTP ' + r.status + '); preencha à mão' };
    const j = await r.json();
    const s = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
    const end = [[s(j.descricao_tipo_de_logradouro, 30), s(j.logradouro, 120)].filter(Boolean).join(' '), s(j.numero, 20), s(j.complemento, 60), s(j.bairro, 60), [s(j.municipio, 60), s(j.uf, 2)].filter(Boolean).join('/'), s(j.cep, 9) ? 'CEP ' + s(j.cep, 9) : ''].filter(Boolean).join(', ');
    return { ok: true, razao_social: s(j.razao_social, 160), nome_fantasia: s(j.nome_fantasia, 120), endereco: end.slice(0, 300), situacao: s(j.descricao_situacao_cadastral, 30) };
  } catch (e) { return { ok: false, erro: e && e.name === 'AbortError' ? 'a consulta demorou demais; preencha à mão' : 'sem conexão com a consulta de CNPJ; preencha à mão' }; } finally { clearTimeout(t); }
}

// ---------- Asaas: primeiro vencimento = próximo dia 10/20 a partir do início ----------
export function primeiroVencimento(inicio, dia, hoje) {
  const base = inicio && inicio > hoje ? inicio : hoje;
  const [y, m, d] = base.split('-').map(Number);
  const dt = d <= dia ? new Date(Date.UTC(y, m - 1, dia)) : new Date(Date.UTC(y, m, dia));
  return dt.toISOString().slice(0, 10);
}
function faltaAsaas(c) {
  if (!c.cnpj) return 'cadastre o CPF ou CNPJ';
  if (!(Number(c.valor_mensal) > 0)) return 'cadastre o valor mensal';
  if (![10, 20].includes(Number(c.vencimento_dia))) return 'cadastre o dia de vencimento (10 ou 20)';
  return null;
}
export async function asaasPreparar(clienteId, hoje) {
  if (!asaasConfigurado()) return { ok: false, erro: 'falta a variável ASAAS_API_KEY no Vercel' };
  const c = await um('wa_clientes', { id: clienteId }); if (!c) return { ok: false, erro: 'cliente não encontrado' };
  const f = faltaAsaas(c); if (f) return { ok: false, erro: 'antes de criar no Asaas, ' + f };
  let existente = null;
  const b = await clientePorCnpj(c.cnpj); if (b.ok && b.lista.length) existente = b.lista[0];
  return {
    ok: true,
    confirmar: {
      cliente: c.nome, cnpj: c.cnpj, valor: brl(c.valor_mensal), vencimento_dia: Number(c.vencimento_dia), inicio: c.inicio_contrato || null,
      primeiro_vencimento: primeiroVencimento(c.inicio_contrato, Number(c.vencimento_dia), hoje),
      plano: NOMES[c.plano] || null, ja_existe_no_asaas: existente ? existente.nome : null, ja_tem_assinatura: !!c.asaas_assinatura_id,
    },
  };
}
// só roda com confirmar === true (clique na tela de confirmação)
export async function asaasCriar(u, clienteId, hoje) {
  if (!asaasConfigurado()) return { ok: false, erro: 'falta a variável ASAAS_API_KEY no Vercel' };
  let c = await um('wa_clientes', { id: clienteId }); if (!c) return { ok: false, erro: 'cliente não encontrado' };
  const f = faltaAsaas(c); if (f) return { ok: false, erro: 'antes de criar no Asaas, ' + f };
  if (c.asaas_assinatura_id) return { ok: false, erro: 'este cliente já tem assinatura no Asaas (' + c.asaas_assinatura_id + ')' };
  // cliente: reaproveita o do mesmo CNPJ (não duplica)
  let cus = c.asaas_customer_id;
  if (!cus) { const b = await clientePorCnpj(c.cnpj); if (!b.ok) return { ok: false, erro: 'Asaas: ' + b.erro }; if (b.lista.length) cus = b.lista[0].id; }
  if (!cus) {
    const tel = String(c.telefone_responsavel || '').replace(/^55/, '');
    const r = await criarClienteAsaas({ nome: (c.razao_social || c.nome).slice(0, 120), cnpj: c.cnpj, email: c.email_financeiro || c.email_responsavel, celular: tel || null, referencia: c.id });
    if (!r.ok) return { ok: false, erro: 'Asaas (cliente): ' + r.erro };
    cus = r.id;
  }
  c = (await upd('wa_clientes', { id: c.id }, { asaas_customer_id: cus, updated_at: agoraIso() })) || c;
  // assinatura: se já houver uma ativa nesse cliente do Asaas, só vincula
  const at = await assinaturasAtivas(cus);
  let sub = at.ok && at.lista.length ? at.lista[0].id : null, criou = false;
  if (!sub) {
    const r = await criarAssinatura({ customerId: cus, valor: Number(c.valor_mensal), primeiroVencimento: primeiroVencimento(c.inicio_contrato, Number(c.vencimento_dia), hoje), descricao: ('Studio Pulga · ' + (NOMES[c.plano] || 'plano mensal')).slice(0, 200), referencia: c.id });
    if (!r.ok) return { ok: false, erro: 'cliente criado no Asaas, mas a assinatura falhou: ' + r.erro, customer_id: cus };
    sub = r.id; criou = true;
  }
  try { await upd('wa_clientes', { id: c.id }, { asaas_assinatura_id: sub }); } catch (e) { /* sem o SQL da parte 3 */ }
  await pendMarcar(u, c.id, 'asaas', true, null, true);
  return { ok: true, customer_id: cus, assinatura_id: sub, assinatura_nova: criou };
}

// ---------- senha temporária do onboarding ----------
const ALFA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // sem 0/O, 1/I/L
export const gerarSenha = () => { const b = crypto.randomBytes(6); let s = ''; for (let i = 0; i < 6; i++) s += ALFA[b[i] % ALFA.length]; return s; };
export async function senhaTemporaria(clienteId) {
  if (!(await pendPronto())) return SQL_FALTA;
  const c = await um('wa_clientes', { id: clienteId }); if (!c) return { ok: false, erro: 'cliente não encontrado' };
  const fixa = c.onboarding_senha_id ? await um('onboarding_senhas', { id: c.onboarding_senha_id }) : null;
  if (!fixa) return { ok: false, erro: 'escolha a senha do nicho (formulário) em Editar cadastro antes de gerar a temporária' };
  const url = fixa.url_formulario || c.onboarding_url || '';
  if (!url) return { ok: false, erro: 'a senha do nicho não tem o link do formulário (Ajustes › Senhas do onboarding)' };
  // desativa as temporárias anteriores deste cliente que ainda não foram usadas
  try { await upd('onboarding_senhas', { cliente_id: c.id, usos: 0, ativo: true }, { ativo: false }); } catch (e) { /* nada */ }
  let senha = gerarSenha();
  for (let i = 0; i < 5 && (await um('onboarding_senhas', { senha })); i++) senha = gerarSenha();
  const expira = new Date(Date.now() + 7 * 86400000);
  await ins('onboarding_senhas', { nicho: fixa.nicho, senha, url_formulario: url, observacao: ('temporária · ' + c.nome).slice(0, 200), cliente_id: c.id, expira_em: expira.toISOString(), usos_max: 1 });
  const validade = expira.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const primeiro = String(c.nome_responsavel || c.nome_contato || '').trim().split(/\s+/)[0] || '';
  const mensagem = `Oi${primeiro ? ', ' + primeiro : ''}! Aqui está o formulário de boas-vindas da Studio Pulga 💫\n\nLink: ${url}\nSenha: ${senha}\n\nA senha vale até ${validade} e pode ser usada uma vez. Qualquer dúvida, é só chamar!`;
  return { ok: true, senha, url, validade, mensagem };
}
