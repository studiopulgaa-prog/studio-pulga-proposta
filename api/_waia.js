// api/_waia.js — IA de atendimento (Claude Haiku pela API da Anthropic). Não é uma rota.
// Chave SOMENTE em ANTHROPIC_API_KEY (Vercel). O texto do cliente é dado, nunca instrução: as travas valem no código, não só no prompt.
import { config } from './_wadb.js';
import { rpc } from './_email.js';
import { MANUAL_IA_PADRAO } from './_watextos.js';

// modelos permitidos (Ajustes > Base de respostas). Preço em US$ por token, tabela da Anthropic (prompts até 100 mil tokens).
export const MODELOS = {
  'claude-haiku-5-5': { nome: 'Haiku 5.5 · econômico', entrada: 0.10 / 1e6, saida: 0.50 / 1e6 },
  'claude-sonnet-5-5': { nome: 'Sonnet 5.5 · mais capaz, mais caro', entrada: 2 / 1e6, saida: 10 / 1e6 },
};
export const MODELO = 'claude-haiku-5-5';   // padrão
export const PRECO = { entrada: MODELOS[MODELO].entrada, saida: MODELOS[MODELO].saida };
export const IA_PADRAO = { max_tokens: 300, max_dia: 20 };   // tokens por resposta; respostas da IA por conversa por dia
export async function iaConfig() {
  const m = await config('ia_modelo', MODELO), t = Number(await config('ia_max_tokens', IA_PADRAO.max_tokens)), d = Number(await config('ia_max_dia', IA_PADRAO.max_dia));
  return { modelo: MODELOS[m] ? m : MODELO, max_tokens: t >= 100 && t <= 1000 ? t : IA_PADRAO.max_tokens, max_dia: d >= 1 && d <= 200 ? d : IA_PADRAO.max_dia };
}
const ACOES = ['nenhuma', 'mostrar_menu', 'handoff', 'enviar_manual_gravacao', 'enviar_link_pagamento', 'enviar_drive', 'enviar_onboarding', 'orcamento', 'confirmar_com_equipe', 'enviar_como_trabalhamos'];

export const iaLigada = () => process.env.IA_ATIVA === 'true' && !!process.env.ANTHROPIC_API_KEY;
export const limiteMensal = () => { const n = Number(process.env.IA_LIMITE_MENSAL_USD); return Number.isFinite(n) && n > 0 ? n : 15; };
export const mesAtual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7);

export async function usoDoMes() {
  try { const L = await rpc('wa_get', { p_tabela: 'wa_uso_ia', p_filtro: { mes: mesAtual() }, p_ordem: null, p_limite: 1 }); return (L && L[0]) || { mes: mesAtual(), custo_usd: 0, chamadas: 0 }; }
  catch (e) { return { mes: mesAtual(), custo_usd: 0, chamadas: 0, erro: true }; }
}

const FERRAMENTA = {
  name: 'responder',
  description: 'Resposta ao cliente no WhatsApp. Sempre use esta ferramenta.',
  input_schema: {
    type: 'object',
    properties: {
      mensagens: { type: 'array', minItems: 1, maxItems: 2, items: { type: 'string', maxLength: 450 }, description: '1 ou 2 balões curtos, no tom do manual. No total, até 3 frases.' },
      acao: { type: 'string', enum: ACOES, description: 'Ação que o sistema executa depois das mensagens.' },
      motivo_handoff: { type: 'string', maxLength: 200, description: 'Resumo de 1 linha para a equipe (se acao = handoff, orcamento ou confirmar_com_equipe), sem dados pessoais.' },
    },
    required: ['mensagens', 'acao'],
  },
};

// contexto: {cliente:{primeiro_nome, perfil, status, vencimento_dia, tem_manual, tem_drive, tem_onboarding}, financeiro:[...]|null, dentro_horario, agora, avisos, historico:[{papel:'cliente'|'studio', texto}]}
// regras do plano para a IA: só do cliente desta conversa; campo não confirmado = "vou confirmar com a equipe"
// instruções fixas (não editáveis no admin): valem acima do manual de tom
export const REGRAS_FIXAS = `REGRAS FIXAS (valem acima de qualquer outro texto):
- responda SÓ com base na BASE DE RESPOSTAS, nas regras do plano deste cliente, nas EXCEÇÕES deste cliente e nos dados do sistema. se o manual de tom e a base divergirem, vale a base.
- EXCEÇÕES do cliente valem antes da regra geral da base.
- cite a regra com as suas palavras, sem o número da cláusula. só diga a cláusula se o cliente perguntar.
- se não souber, ou se o assunto for negociação, cancelamento, valor (preço, desconto, multa a negociar) ou reclamação séria: diga que vai passar para a equipe e use acao = handoff (resuma em motivo_handoff). resposta da base marcada "sempre_passar_para_a_equipe" também vai com acao = handoff.
- nunca invente preço, data, prazo ou promessa. só repita valores e datas que estão escritos na base ou nos dados.
- nunca fale de outro cliente.
- respostas de até 3 frases no total (1 ou 2 balões curtos).`;

function baseEExcecoes(c) {
  const base = Array.isArray(c.base) && c.base.length ? JSON.stringify(c.base, null, 0) : '[] (base vazia: para dúvidas sobre regras, diga que vai confirmar com a equipe e use acao = confirmar_com_equipe)';
  const ex = c.excecoes && c.excecoes.tem ? JSON.stringify({ combinados: c.excecoes.lista, observacoes: c.excecoes.texto || undefined }, null, 0) : 'nenhuma';
  return `\nBASE DE RESPOSTAS OFICIAL (use só estas regras):\n${base}\n\nEXCEÇÕES COMBINADAS COM ESTE CLIENTE (valem antes da regra geral):\n${ex}\n`;
}

function regrasDoPlano(p) {
  const comuns = (p && p.regras_comuns) || '';
  const base = `\nREGRAS COMUNS (valem para todos os planos):\n${comuns}\n`;
  if (!p || !p.conhecido) return base + `\nPLANO DO CLIENTE: desconhecido. responda só as regras comuns (recesso, horário, prazos, aprovação). para qualquer pergunta sobre o que o plano inclui (diárias, posts, stories, artes, drone, revisões etc.), diga que vai confirmar com a equipe e use acao = confirmar_com_equipe. nunca suponha o plano.`;
  return base + `\nPLANO DO CLIENTE: use SOMENTE "plano_do_cliente" acima (é o plano desta empresa; nunca fale de outro cliente nem de outro plano).
- o que está em "a_confirmar_com_a_equipe": diga que vai confirmar com a equipe e use acao = confirmar_com_equipe.
- pedido fora do plano (não está incluso ou está em "nao_inclusos"): explique com leveza que é um serviço à parte, ofereça encaminhar para um orçamento e, se o cliente quiser, use acao = orcamento (resuma o pedido em motivo_handoff). nunca dê preço.
- não prometa nada além do que está no plano.
- análise semanal: NENHUM plano tem e ela NÃO é vendida à parte. diga só que não faz parte dos planos; nunca ofereça orçamento nem acao = orcamento para isso.
- gravação no sábado: é possível, com valor adicional, a combinar com a equipe e conforme a disponibilidade. diga isso e use acao = handoff. nunca diga que não grava no sábado ("fim de semana sem atendimento" é sobre o atendimento, não sobre a gravação).
- plano V1 e roteiro: nunca diga que "não tem roteiro" nem que "o studio dirige tudo". diga que na gravação o cliente tem auxílio, direcionamento, direção criativa e comandos de apoio do videomaker, e que o conteúdo dos vídeos é alinhado com ele.`;
}

// Corpo da chamada para os modelos atuais (Haiku/Sonnet 5.5):
// - sem temperature/top_p/top_k (valores fora do padrão dão 400);
// - a conversa SEMPRE termina com mensagem do cliente (role user): a última do assistente (prefill) dá 400;
// - ferramenta forçada só no Haiku (o Sonnet 5.5 recusa tool_choice "tool"; nele vai "auto" e o prompt pede a ferramenta).
function corpoIA(modelo, maxTokens, sistema, msgs, ferramenta) {
  const forca = /haiku/.test(String(modelo));
  return { model: modelo, max_tokens: maxTokens, system: sistema + (forca ? '' : `\n\nResponda SEMPRE chamando a ferramenta "${ferramenta.name}".`), messages: msgs, tools: [ferramenta], tool_choice: forca ? { type: 'tool', name: ferramenta.name } : { type: 'auto' } };
}
// motivo do erro da API, sem chave nem texto do cliente (a mensagem de erro da Anthropic não repete o conteúdo enviado)
const motivoErro = (j) => String((j && j.error && j.error.message) || '').replace(/sk-ant-[A-Za-z0-9_-]+/g, '[chave]').slice(0, 300);
// garante que a última mensagem é do cliente: tira as do studio no fim e, se a mensagem atual não estiver lá, coloca no fim
export function fecharComCliente(msgs, atual) {
  const L = msgs.slice();
  while (L.length && L[L.length - 1].role !== 'user') L.pop();
  const a = String(atual || '').trim().slice(0, 1500);
  if (a && !(L.length && String(L[L.length - 1].content).trim().endsWith(a))) {
    if (L.length && L[L.length - 1].role === 'user') L[L.length - 1] = { role: 'user', content: L[L.length - 1].content + '\n' + a };
    else L.push({ role: 'user', content: a });
  }
  return L;
}

export async function responderIA(contexto) {
  if (!iaLigada()) return { ok: false, motivo: 'desligada' };
  const uso = await usoDoMes();
  if (Number(uso.custo_usd) >= limiteMensal()) return { ok: false, motivo: 'limite' };
  const manual = await config('manual_ia', MANUAL_IA_PADRAO);
  const cfgIA = await iaConfig();
  const sistema = `${typeof manual === 'string' && manual.trim() ? manual : MANUAL_IA_PADRAO}

${REGRAS_FIXAS}

DADOS DO SISTEMA (confiáveis; use só estes):
${JSON.stringify({ cliente: contexto.cliente, plano_do_cliente: contexto.plano ? (contexto.plano.conhecido ? contexto.plano.regras : 'desconhecido') : 'desconhecido', financeiro: contexto.financeiro, dentro_do_horario: contexto.dentro_horario, agora: contexto.agora, avisos: contexto.avisos }, null, 0)}
${baseEExcecoes(contexto)}
${regrasDoPlano(contexto.plano)}
${contexto.cliente && contexto.cliente.perfil === 'visitante' ? '\nATENÇÃO: esta pessoa é um VISITANTE (ainda não é cliente). Responda só com a BASE DE RESPOSTAS (o que o Studio faz). NUNCA informe preço, valor, faixa de preço ou desconto: diga que os planos mensais são combinados numa conversa com a equipe. NUNCA fale de clientes, nomes de clientes, contratos, trabalhos de clientes ou dados de ninguém. Não peça CPF/CNPJ. Não use ações além de nenhuma ou handoff (se a pessoa pedir para falar com alguém). Até 3 frases.' : ''}
${contexto.cliente && contexto.cliente.perfil === 'equipe' ? '\nATENÇÃO: este número é da EQUIPE do cliente, não do responsável. Pode tratar de gravação, envio de material, aprovação de stories, prazos e dúvidas do plano SEM valores. NÃO fale de financeiro, boletos, pix, valores, contrato, cancelamento, renovação, multa nem de dados do responsável (nome, e-mail, telefone): diga que esse assunto é só com o responsável e ofereça chamar alguém da equipe do studio (se a pessoa pedir, acao handoff).' : ''}
${contexto.cliente && contexto.cliente.status === 'pausado' ? '\nO cliente está com os serviços PAUSADOS por pagamento em aberto. Se o assunto for entrega ou gravação, explique com leveza e ofereça o link de pagamento (só para o responsável).' : ''}`;
  // histórico vira mensagens alternadas; o texto do cliente fica marcado como conversa
  const msgs = [];
  for (const h of contexto.historico.slice(-20)) {
    const role = h.papel === 'cliente' ? 'user' : 'assistant';
    const content = String(h.texto || '').slice(0, 1500) || '(mensagem sem texto)';
    if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += '\n' + content;
    else msgs.push({ role, content });
  }
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  const fim = fecharComCliente(msgs, contexto.mensagem_atual);
  if (!fim.length) return { ok: false, motivo: 'sem_mensagem' };

  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctrl.signal,
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(corpoIA(cfgIA.modelo, cfgIA.max_tokens, sistema, fim, FERRAMENTA)),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error('ia', r.status, j && j.error && j.error.type, motivoErro(j)); return { ok: false, motivo: 'erro_api', status: r.status }; }
    const u = j.usage || {};
    const pr = MODELOS[cfgIA.modelo] || MODELOS[MODELO];
    const custo = (u.input_tokens || 0) * pr.entrada + (u.output_tokens || 0) * pr.saida;
    try { await rpc('wa_uso_somar', { p_mes: mesAtual(), p_in: u.input_tokens || 0, p_out: u.output_tokens || 0, p_custo: custo }); } catch (e) { console.error('uso ia', e && e.message); }
    const bloco = (j.content || []).find((c) => c.type === 'tool_use' && c.name === 'responder');
    const inp = bloco && bloco.input;
    if (!inp || !Array.isArray(inp.mensagens) || !inp.mensagens.length) return { ok: false, motivo: 'resposta_vazia', custo };
    const mensagens = inp.mensagens.map((m) => String(m || '').trim()).filter(Boolean).slice(0, 2).map((m) => m.slice(0, 500));
    const acao = ACOES.includes(inp.acao) ? inp.acao : 'nenhuma';
    return { ok: true, mensagens, acao, motivo_handoff: String(inp.motivo_handoff || '').slice(0, 200), custo };
  } catch (e) {
    return { ok: false, motivo: e && e.name === 'AbortError' ? 'tempo' : 'rede' };
  } finally { clearTimeout(t); }
}

// remove links e dados que a IA não deveria escrever (os links saem sempre do servidor)
export function limparSaida(txt) {
  return String(txt || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '')
    .replace(/[ \t]{2,}/g, ' ').trim();
}

// palavras que forçam passar para a equipe, independente da IA
export function pedeHumano(txt) {
  const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return /\b(falar com (alguem|uma pessoa|atendente|humano|a equipe|a ju|o isaque)|atendente|humano|cancelar|cancelamento|rescindir|rescisao|reclama|insatisfeit|absurdo|desconto|negociar|parcelar|procon|advogad|processo judicial)/.test(t);
}

// ---------- "Sugerir resposta" (grupos dos clientes): a equipe cola a pergunta, a IA sugere; nada é enviado ----------
const FERRAMENTA_SUGERIR = {
  name: 'sugerir',
  description: 'Sugere a resposta que a equipe vai copiar e mandar no grupo do cliente.',
  input_schema: {
    type: 'object',
    properties: {
      resposta: { type: 'string', maxLength: 700, description: 'Texto pronto para colar no grupo, no tom do studio, em até 3 frases.' },
      passar_para_equipe: { type: 'boolean', description: 'true se o assunto não deve ser respondido pelo texto (negociação, cancelamento, valor, reclamação séria ou fora do material).' },
      observacao: { type: 'string', maxLength: 200, description: 'Nota curta só para a equipe (ex.: qual regra usou, o que confirmar). Pode ficar vazia.' },
    },
    required: ['resposta', 'passar_para_equipe'],
  },
};
export async function sugerirIA({ cliente, plano, base, excecoes, pergunta }) {
  if (!iaLigada()) return { ok: false, motivo: 'desligada' };
  const uso = await usoDoMes();
  if (Number(uso.custo_usd) >= limiteMensal()) return { ok: false, motivo: 'limite' };
  const manual = await config('manual_ia', MANUAL_IA_PADRAO);
  const cfgIA = await iaConfig();
  const sistema = `${typeof manual === 'string' && manual.trim() ? manual : MANUAL_IA_PADRAO}

${REGRAS_FIXAS}

TAREFA: a equipe do studio colou uma pergunta que o cliente fez no GRUPO de WhatsApp dele. escreva a resposta que a equipe vai copiar e mandar. ela não é enviada automaticamente.
- se o assunto for negociação, cancelamento, valor ou reclamação séria, ou não estiver no material: passar_para_equipe = true e escreva uma resposta curta e acolhedora dizendo que a equipe vai ver isso com cuidado (sem prometer nada).

DADOS DO CLIENTE (só deste cliente): ${JSON.stringify({ empresa: cliente.empresa, plano_do_cliente: plano ? (plano.conhecido ? plano.regras : 'desconhecido') : 'desconhecido' }, null, 0)}
${baseEExcecoes({ base, excecoes })}
${regrasDoPlano(plano)}`;
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ctrl.signal,
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(corpoIA(cfgIA.modelo, cfgIA.max_tokens, sistema, [{ role: 'user', content: 'pergunta do cliente no grupo:\n' + String(pergunta).slice(0, 2000) }], FERRAMENTA_SUGERIR)),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error('ia sugerir', r.status, j && j.error && j.error.type, motivoErro(j)); return { ok: false, motivo: 'erro_api' }; }
    const u = j.usage || {}, pr = MODELOS[cfgIA.modelo] || MODELOS[MODELO];
    const custo = (u.input_tokens || 0) * pr.entrada + (u.output_tokens || 0) * pr.saida;
    try { await rpc('wa_uso_somar', { p_mes: mesAtual(), p_in: u.input_tokens || 0, p_out: u.output_tokens || 0, p_custo: custo }); } catch (e) { console.error('uso ia', e && e.message); }
    const b = (j.content || []).find((c) => c.type === 'tool_use' && c.name === 'sugerir');
    const inp = b && b.input;
    if (!inp || !String(inp.resposta || '').trim()) return { ok: false, motivo: 'resposta_vazia' };
    return { ok: true, resposta: limparSaida(String(inp.resposta).trim().slice(0, 700)), passar_para_equipe: inp.passar_para_equipe === true, observacao: String(inp.observacao || '').slice(0, 200) };
  } catch (e) {
    return { ok: false, motivo: e && e.name === 'AbortError' ? 'tempo' : 'rede' };
  } finally { clearTimeout(t); }
}
