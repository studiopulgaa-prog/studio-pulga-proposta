// api/_waia.js — IA de atendimento (Claude Haiku para o simples, Sonnet para perguntas abertas; API da Anthropic). Não é uma rota.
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
export const MODELO_ABERTO = 'claude-sonnet-5-5';   // perguntas abertas, longas, com várias dúvidas ou que o modelo simples não resolveu com confiança
// limites (Ajustes > Base de respostas): gasto total do mês (US$) e quanto dele pode ir para o Sonnet
export const ROTEADOR_PADRAO = { aberto_ligado: true, max_tokens_aberto: 600, limite_total_usd: 15, limite_aberto_usd: 10 };
const num = (v, min, max, pad) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : pad; };
export async function iaConfig() {
  const m = await config('ia_modelo', MODELO), t = Number(await config('ia_max_tokens', IA_PADRAO.max_tokens)), d = Number(await config('ia_max_dia', IA_PADRAO.max_dia));
  const envLim = Number(process.env.IA_LIMITE_MENSAL_USD);
  const ligado = await config('ia_aberto_ligado', ROTEADOR_PADRAO.aberto_ligado);
  return {
    modelo: MODELOS[m] ? m : MODELO, max_tokens: t >= 100 && t <= 1000 ? t : IA_PADRAO.max_tokens, max_dia: d >= 1 && d <= 200 ? d : IA_PADRAO.max_dia,
    aberto_ligado: ligado !== false && ligado !== 'false',
    max_tokens_aberto: num(await config('ia_max_tokens_aberto', ROTEADOR_PADRAO.max_tokens_aberto), 200, 1500, ROTEADOR_PADRAO.max_tokens_aberto),
    limite_total_usd: num(await config('ia_limite_total_usd', Number.isFinite(envLim) && envLim > 0 ? envLim : ROTEADOR_PADRAO.limite_total_usd), 0, 1000, ROTEADOR_PADRAO.limite_total_usd),
    limite_aberto_usd: num(await config('ia_limite_aberto_usd', ROTEADOR_PADRAO.limite_aberto_usd), 0, 1000, ROTEADOR_PADRAO.limite_aberto_usd),
  };
}
const ACOES = ['nenhuma', 'mostrar_menu', 'handoff', 'enviar_manual_gravacao', 'enviar_link_pagamento', 'enviar_drive', 'enviar_onboarding', 'orcamento', 'confirmar_com_equipe', 'enviar_como_trabalhamos'];

export const iaLigada = () => process.env.IA_ATIVA === 'true' && !!process.env.ANTHROPIC_API_KEY;
export const limiteMensal = async () => (await iaConfig()).limite_total_usd;
const apelido = (modelo) => (/sonnet/.test(String(modelo)) ? 'sonnet' : 'haiku');
export const mesAtual = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7);

export async function usoDoMes() {
  try { const L = await rpc('wa_get', { p_tabela: 'wa_uso_ia', p_filtro: { mes: mesAtual() }, p_ordem: null, p_limite: 1 }); return (L && L[0]) || { mes: mesAtual(), custo_usd: 0, chamadas: 0 }; }
  catch (e) { return { mes: mesAtual(), custo_usd: 0, chamadas: 0, erro: true }; }
}
// uso separado por modelo (linhas extras em wa_uso_ia com a chave "AAAA-MM|modelo"; a linha "AAAA-MM" continua sendo o total)
async function linhaUso(chave) {
  try { const L = await rpc('wa_get', { p_tabela: 'wa_uso_ia', p_filtro: { mes: chave }, p_ordem: null, p_limite: 1 }); return (L && L[0]) || null; } catch (e) { return null; }
}
export async function usoPorModelo(mes = mesAtual()) {
  const out = {};
  for (const k of ['haiku', 'sonnet']) {
    const u = await linhaUso(mes + '|' + k), r = await linhaUso(mes + '|resp|' + k);
    out[k] = { chamadas: (u && u.chamadas) || 0, custo_usd: Number((u && u.custo_usd) || 0), tokens_in: Number((u && u.tokens_in) || 0), tokens_out: Number((u && u.tokens_out) || 0), respostas: (r && r.chamadas) || 0 };
  }
  return out;
}
async function somarUso(modelo, u) {
  const pr = MODELOS[modelo] || MODELOS[MODELO];
  const custo = (u.input_tokens || 0) * pr.entrada + (u.output_tokens || 0) * pr.saida;
  for (const chave of [mesAtual(), mesAtual() + '|' + apelido(modelo)]) {
    try { await rpc('wa_uso_somar', { p_mes: chave, p_in: u.input_tokens || 0, p_out: u.output_tokens || 0, p_custo: custo }); } catch (e) { console.error('uso ia', e && e.message); }
  }
  return custo;
}
const contarResposta = (modelo) => rpc('wa_uso_somar', { p_mes: mesAtual() + '|resp|' + apelido(modelo), p_in: 0, p_out: 0, p_custo: 0 }).catch(() => null);
// escolha do modelo: aberto (Sonnet) para perguntas longas, abertas ou com várias dúvidas; o resto vai ao simples (Haiku)
export function perguntaAberta(txt) {
  const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const perguntas = (t.match(/\?/g) || []).length;
  if (t.length >= 220 || perguntas >= 2) return true;
  if (/\b(qual a diferenca|diferenca entre|como funciona|me explica|explica (melhor|como)|por que|porque nao|o que acontece se|e se eu|vale a pena|compensa)\b/.test(t)) return true;
  if (perguntas >= 1 && /\?.*\b(e|tambem|alem disso)\b.*|\b(e quanto tempo|e qual|e como|e se)\b/.test(t)) return true;
  return false;
}

const FERRAMENTA = {
  name: 'responder',
  description: 'Resposta ao cliente no WhatsApp. Sempre use esta ferramenta.',
  input_schema: {
    type: 'object',
    properties: {
      mensagens: { type: 'array', minItems: 1, maxItems: 2, items: { type: 'string', maxLength: 450 }, description: '1 ou 2 balões curtos, no tom do manual e no FORMATO WHATSAPP (tópicos com "• ", *negrito* só no essencial). No total, até 3 frases.' },
      acao: { type: 'string', enum: ACOES, description: 'Ação que o sistema executa depois das mensagens.' },
      motivo_handoff: { type: 'string', maxLength: 200, description: 'Resumo de 1 linha para a equipe (se acao = handoff, orcamento ou confirmar_com_equipe), sem dados pessoais.' },
      confianca: { type: 'string', enum: ['alta', 'baixa'], description: 'alta = a base/plano responde com segurança tudo que foi perguntado. baixa = pergunta aberta, várias dúvidas juntas, ou você não tem certeza da resposta.' },
    },
    required: ['mensagens', 'acao', 'confianca'],
  },
};
const FERRAMENTA_ABERTA = { ...FERRAMENTA, input_schema: { ...FERRAMENTA.input_schema, properties: { ...FERRAMENTA.input_schema.properties, mensagens: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', maxLength: 600 }, description: '1 a 3 balões curtos, no tom do manual e no FORMATO WHATSAPP (tópicos com "• ", *negrito* só no essencial). No total, até 6 frases.' } }, required: ['mensagens', 'acao'] } };
delete FERRAMENTA_ABERTA.input_schema.properties.confianca;

// contexto: {cliente:{primeiro_nome, perfil, status, vencimento_dia, tem_manual, tem_drive, tem_onboarding}, financeiro:[...]|null, dentro_horario, agora, avisos, historico:[{papel:'cliente'|'studio', texto}]}
// regras do plano para a IA: só do cliente desta conversa; campo não confirmado = "vou confirmar com a equipe"
// instruções fixas (não editáveis no admin): valem acima do manual de tom
export const REGRAS_FIXAS = `REGRAS FIXAS (valem acima de qualquer outro texto):
- responda SÓ com base na BASE DE RESPOSTAS, nas regras do plano deste cliente, nas EXCEÇÕES deste cliente e nos dados do sistema. se o manual de tom e a base divergirem, vale a base.
- EXCEÇÕES do cliente valem antes da regra geral da base.
- REGRA DO CONTRATO (vale acima de tudo): os contratos variam por cliente. NUNCA cite número de item do contrato, penalidades, encargos, porcentagens, valor de hora extra ou de qualquer taxa, prazos com consequência (antecedência de horas/dias, diária perdida, publicação sem aprovação, pausa de serviços), prazo de entrega, rescisão, cancelamento, aviso prévio, arquivos brutos, drive ou encerramento, desconto, reposição, garantia de resultado, e nunca interprete o contrato. sobre esses temas responda só: "esse assunto depende do seu contrato, então vou passar pra equipe te responder 💫" e use acao = handoff.
- você só dá orientação operacional: horário, como enviar material, como aprovar (passo a passo), dicas de gravação e câmera, o que está ou não incluso em cada plano, duração da diária e a tolerância de 20 min.
- o plano V1 é um plano separado (não é o plano 01): 1 captação por mês de até 2h, 3 vídeos de até 1 min ou 4 de 30 s, edição simples com 1 ajuste; não inclui postagem, stories, reunião, drone, artes nem foto de capa. nunca diga "não tem roteiro": diga "auxílio, direcionamento, direção criativa e comandos de apoio na gravação". nunca cite valores nem adicionais do V1.
- se não souber, ou se o assunto for negociação, cancelamento, valor ou reclamação séria: diga que vai passar para a equipe e use acao = handoff (resuma em motivo_handoff). resposta da base marcada "sempre_passar_para_a_equipe" também vai com acao = handoff.
- nunca invente preço, data, prazo ou promessa. só repita valores e datas que estão escritos na base ou nos dados.
- nunca fale de outro cliente.
- hora extra / hora adicional da diária: é tema de contrato (resposta neutra acima + handoff).
- respostas de até 3 frases no total (1 ou 2 balões curtos).
- nunca afirme o que o sistema não mostra: se um post foi postado, agendado, publicado ou se já saiu, se a equipe já viu, se o material chegou ou foi editado. sobre status de post diga só que não consegue ver o status por aqui e que anotou pra equipe confirmar (quando voltar, se estiver fora do horário), e use acao = confirmar_com_equipe. nunca diga coisas como "os posts ficam agendados antes".
- recesso e horário de atendimento: se ja_avisou_horario = true nos dados, NÃO fale de recesso, horário nem de quando a equipe volta (a conversa já recebeu esse aviso). se for false e estiver fora do horário, cite em no máximo 1 frase.
- cumprimento ou agradecimento: 1 linha curta e simpática, sem oferecer o menu. use acao = mostrar_menu só quando o cliente pedir o menu ou ajuda.

FORMATO WHATSAPP (vale sempre):
- 1 ideia por bloco, com uma linha em branco entre blocos de assuntos diferentes.
- quando listar 2 ou mais itens, use tópicos, cada um em linha própria começando com "• ". lista numerada ("1. ") só para passos em ordem. nada de lista dentro de lista.
- *negrito com um asterisco de cada lado* só nas informações-chave: horário, data, prazo, valor, nome de plano e a ação importante. no máximo 3 a 5 trechos por mensagem. _itálico_ só para observações.
- tom da ju: tudo em minúsculas, curto e próximo.
- emoji discreto de sinalização no começo do tópico quando ajudar: ✅ ⚠️ 📅 💰 📍 🎥.
- nunca use Markdown de site: nada de **dois asteriscos**, # títulos, tabelas, blocos de código ou ---.`;
const REGRA_ABERTA = `MODO PERGUNTA ABERTA (esta mensagem tem várias dúvidas ou pede explicação):
- responda TODAS as dúvidas, na ordem, em até 6 frases no total (até 3 balões curtos). isso substitui o limite de 3 frases.
- mesmo tom do bot: frases curtas, direto, emoji discreto. use o FORMATO WHATSAPP: um bloco por dúvida, tópicos com "• " e *negrito* só no essencial. sem listas longas nem textão.
- as mesmas travas: nada fora do plano, nada de preço/orçamento, financeiro só com o responsável, e se não souber passe para a equipe.`;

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

// roteador: aberta → Sonnet; simples → Haiku (se o Haiku responder com confiança baixa, tenta o Sonnet).
// limite do Sonnet acabou → fica no Haiku; limite total acabou → { motivo: 'limite' } (o bot passa para a equipe)
export async function responderIA(contexto) {
  if (!iaLigada()) return { ok: false, motivo: 'desligada' };
  const cfgIA = await iaConfig();
  const uso = await usoDoMes();
  if (Number(uso.custo_usd) >= cfgIA.limite_total_usd) return { ok: false, motivo: 'limite' };
  const porModelo = await usoPorModelo();
  const abertoOk = cfgIA.aberto_ligado && cfgIA.modelo !== MODELO_ABERTO && porModelo.sonnet.custo_usd < cfgIA.limite_aberto_usd;
  const aberta = perguntaAberta(contexto.mensagem_atual);
  let r;
  if (aberta && abertoOk) {
    r = await chamarIA(contexto, MODELO_ABERTO, cfgIA.max_tokens_aberto, true);
    if (r.ok) r.rota = 'aberta';
    else { r = await chamarIA(contexto, cfgIA.modelo, cfgIA.max_tokens, false); if (r.ok) r.rota = 'aberta_sem_sonnet'; }   // Sonnet falhou: cai no simples
  } else {
    r = await chamarIA(contexto, cfgIA.modelo, cfgIA.max_tokens, cfgIA.modelo === MODELO_ABERTO);
    if (r.ok && r.confianca === 'baixa' && abertoOk) {
      const total = Number(uso.custo_usd) + (r.custo || 0);
      if (total < cfgIA.limite_total_usd) { const r2 = await chamarIA(contexto, MODELO_ABERTO, cfgIA.max_tokens_aberto, true); if (r2.ok) { r2.rota = 'confianca_baixa'; r2.custo = (r2.custo || 0) + (r.custo || 0); r = r2; } }
    }
    if (r.ok && !r.rota) r.rota = aberta ? 'aberta_sem_sonnet' : 'simples';
  }
  if (r.ok) await contarResposta(r.modelo);
  return r;
}
async function chamarIA(contexto, modelo, maxTokens, modoAberto) {
  const manual = await config('manual_ia', MANUAL_IA_PADRAO);
  const sistema = `${typeof manual === 'string' && manual.trim() ? manual : MANUAL_IA_PADRAO}

${REGRAS_FIXAS}

DADOS DO SISTEMA (confiáveis; use só estes):
${JSON.stringify({ cliente: contexto.cliente, plano_do_cliente: contexto.plano ? (contexto.plano.conhecido ? contexto.plano.regras : 'desconhecido') : 'desconhecido', financeiro: contexto.financeiro, dentro_do_horario: contexto.dentro_horario, ja_avisou_horario: !!contexto.ja_avisou_horario, agora: contexto.agora, avisos: contexto.avisos }, null, 0)}
${baseEExcecoes(contexto)}
${regrasDoPlano(contexto.plano)}
${contexto.cliente && contexto.cliente.perfil === 'visitante' ? '\nATENÇÃO: esta pessoa é um VISITANTE (ainda não é cliente). Responda só com a BASE DE RESPOSTAS (o que o Studio faz). NUNCA informe preço, valor, faixa de preço ou desconto: diga que os planos mensais são combinados numa conversa com a equipe. NUNCA fale de clientes, nomes de clientes, contratos, trabalhos de clientes ou dados de ninguém. Não peça CPF/CNPJ. Não use ações além de nenhuma ou handoff (se a pessoa pedir para falar com alguém). Até 3 frases.' : ''}
${contexto.cliente && contexto.cliente.perfil === 'equipe' ? '\nATENÇÃO: este número é da EQUIPE do cliente, não do responsável. Pode tratar de gravação, envio de material, aprovação de stories e dúvidas do plano SEM valores. NÃO fale de financeiro, boletos, pix, valores, contrato, cancelamento, renovação, encargos nem de dados do responsável (nome, e-mail, telefone): diga que esse assunto é só com o responsável e ofereça chamar alguém da equipe do studio (se a pessoa pedir, acao handoff).' : ''}
${contexto.cliente && contexto.cliente.status === 'pausado' ? '\nEste cliente tem pagamento em aberto. Se o assunto for entrega ou gravação, diga que a equipe vai responder e, só para o responsável, ofereça o link de pagamento. Não fale de pausa nem de contrato.' : ''}${modoAberto ? '\n\n' + REGRA_ABERTA : ''}`;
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
      body: JSON.stringify(corpoIA(modelo, maxTokens, sistema, fim, modoAberto ? FERRAMENTA_ABERTA : FERRAMENTA)),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { console.error('ia', modelo, r.status, j && j.error && j.error.type, motivoErro(j)); return { ok: false, motivo: 'erro_api', status: r.status, modelo }; }
    const custo = await somarUso(modelo, j.usage || {});
    const bloco = (j.content || []).find((c) => c.type === 'tool_use' && c.name === 'responder');
    const inp = bloco && bloco.input;
    if (!inp || !Array.isArray(inp.mensagens) || !inp.mensagens.length) return { ok: false, motivo: 'resposta_vazia', custo, modelo };
    const mensagens = inp.mensagens.map((m) => String(m || '').trim()).filter(Boolean).slice(0, modoAberto ? 3 : 2).map((m) => m.slice(0, modoAberto ? 650 : 500));
    const acao = ACOES.includes(inp.acao) ? inp.acao : 'nenhuma';
    return { ok: true, mensagens, acao, motivo_handoff: String(inp.motivo_handoff || '').slice(0, 200), custo, modelo, confianca: inp.confianca === 'baixa' ? 'baixa' : 'alta' };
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
  const cfgIA = await iaConfig();
  const uso = await usoDoMes();
  if (Number(uso.custo_usd) >= cfgIA.limite_total_usd) return { ok: false, motivo: 'limite' };
  const manual = await config('manual_ia', MANUAL_IA_PADRAO);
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
    await somarUso(cfgIA.modelo, j.usage || {});
    const b = (j.content || []).find((c) => c.type === 'tool_use' && c.name === 'sugerir');
    const inp = b && b.input;
    if (!inp || !String(inp.resposta || '').trim()) return { ok: false, motivo: 'resposta_vazia' };
    return { ok: true, resposta: limparSaida(String(inp.resposta).trim().slice(0, 700)), passar_para_equipe: inp.passar_para_equipe === true, observacao: String(inp.observacao || '').slice(0, 200) };
  } catch (e) {
    return { ok: false, motivo: e && e.name === 'AbortError' ? 'tempo' : 'rede' };
  } finally { clearTimeout(t); }
}
