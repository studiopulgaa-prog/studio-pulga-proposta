// api/_previa.js — prévia REAL da formatação nova, só para o número do TESTE_WHATSAPP. Não é uma rota.
// No WhatsApp do número de teste: "#previa" (menu, gravação, diária, recesso, stories, atraso, aprovação, hora extra, alerta) ou "#previa regua" (cobranças).
// Nunca manda para outro número: confere o destino antes de cada envio.
import { texto, lista, ehNumeroTeste, esperarEntrega } from './_wa.js';
import { MENU_CLIENTE, MENU_GRAVACAO, MENU_PADRAO, TEMPLATES } from './_watextos.js';
import { KB_FORMATADO as K } from './_kbformatado.js';
import { mensagensPagamento } from './_pagdados.js';

const FATURA = 'https://www.asaas.com/i/exemplo123';
const PIX = '00020101021226820014br.gov.bcb.pix2560pix.exemplo.com/qr/v2/cobv/EXEMPLO-NAO-PAGUE5204000053039865406100.005802BR5913STUDIO PULGA6011PRAIA GRANDE62070503***6304ABCD';
const LINHA = '00190.00009 01234.567890 12345.678901 1 99990000249000';
const preenche = (t, v) => t.replace(/\{\{(\d+)\}\}/g, (m, i) => (v[i - 1] == null ? m : v[i - 1]));

export async function previa(conv, qual = 'bot') {
  if (!conv || !ehNumeroTeste(conv.telefone)) return { ok: false, erro: 'só o número de teste recebe prévia' };
  const op = { origem: 'sistema', conversa_id: conv.id };
  const tel = conv.telefone;
  let r = null;
  const manda = async (fn) => { if (r) await esperarEntrega(r, { min: 900 }); if (!ehNumeroTeste(tel)) return; r = await fn(); };
  const rotulo = (t) => manda(() => texto(tel, '🧪 _prévia · ' + t + '_', op));
  if (qual === 'regua') {
    const casos = [
      ['lembrete D-3', 'lembrete_vencimento_v2', ['Isaque', 'mensalidade de dezembro/2026', 'R$ 2.490,00', '20/12 (em 3 dias)']],
      ['vencimento hoje', 'cobranca_hoje_v2', ['Isaque', 'mensalidade de dezembro/2026', 'R$ 2.490,00', '20/12 (hoje)']],
      ['atraso D+2', 'pagamento_nao_identificado_v2', ['Isaque', 'mensalidade de dezembro/2026', 'R$ 2.490,00', '20/12 (2 dias de atraso)']],
      ['atraso D+5 (aviso de pausa)', 'aviso_atraso_pausa_v2', ['Isaque', 'mensalidade de dezembro/2026', 'R$ 2.490,00', '20/12 (5 dias de atraso)', 'Conforme a cláusula 5.4 do contrato']],
      ['site em atraso (D+5)', 'site_aviso_pausa_v2', ['Isaque', 'R$ 1.500,00', '20/12 (5 dias de atraso)']],
      ['pagamento confirmado', 'pagamento_confirmado_v2', ['Isaque', 'R$ 2.490,00', '16/12', 'Tudo em dia por aqui.']],
      ['assinatura pendente', 'lembrete_assinatura_v2', ['Isaque', 'contrato']],
    ];
    for (const [rot, nome, vars] of casos) {
      const t = TEMPLATES.find((x) => x.name === nome);
      await rotulo(rot + (t.pagamento ? ' · no modelo vêm os botões "Ver fatura" e "Pix e boleto"' : ''));
      await manda(() => texto(tel, preenche(t.texto, vars), op));
    }
    await rotulo('dados de pagamento (mensagens separadas, depois do modelo ou ao tocar em "Pix e boleto")');
    for (const m of mensagensPagamento({ pix: PIX, linha: LINHA, link: FATURA })) await manda(() => texto(tel, m, op));
    return { ok: true, qual };
  }
  await rotulo('menu principal');
  await manda(() => lista(tel, { corpo: MENU_PADRAO.saudacao_cliente.replace('{nome}', 'isaque'), botao: 'ver opções', itens: MENU_CLIENTE }, op));
  await rotulo('abertura da gravação (menu Gravação)');
  await manda(() => lista(tel, { corpo: MENU_PADRAO.grav_menu, botao: 'ver opções', itens: MENU_GRAVACAO }, op));
  for (const k of ['diaria', 'recesso', 'stories', 'atraso_pagamento', 'aprovacao']) { await rotulo('base de respostas · ' + k); await manda(() => texto(tel, K[k], op)); }
  await rotulo('pergunta "quanto custa a hora extra?" (assunto de contrato: resposta neutra + equipe)');
  await manda(() => texto(tel, MENU_PADRAO.contrato_neutro, op));
  await rotulo('alerta para a equipe (alerta_equipe_v2, quando a Meta aprovar)');
  const t = TEMPLATES.find((x) => x.name === 'alerta_equipe_v2');
  await manda(() => texto(tel, preenche(t.texto, ['Exemplo Arquitetura', 'quer saber o valor da hora adicional da diária', 'Plano 02', 'qui, 17/12, até 18h']), op));
  return { ok: true, qual };
}
