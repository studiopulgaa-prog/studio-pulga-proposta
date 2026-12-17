// api/_waformat.js — formatador central das mensagens do bot no WhatsApp. Não é uma rota.
// Todo texto que o bot manda (menu, IA, base de respostas, avisos, régua) passa por aqui (em api/_wa.js).
// Mensagens digitadas pela equipe no admin/app NÃO passam (o texto delas sai como foi escrito).

const LIMITE_NEGRITO = 12;         // rede de segurança: acima de 12 trechos em *negrito*, o resto sai sem negrito (o padrão é 3 a 5)
export const LIMITE_PARTE = 700;   // acima disso, a mensagem é quebrada em 2 ou 3 por blocos
const MAX_PARTES = 3;

// texto "bruto" (código pix, linha digitável, link sozinho): não mexe em nada
const ehCodigo = (t) => { const s = String(t || '').trim(); return s.length >= 30 && !/\s/.test(s); };
const ehLista = (l) => /^(• |\d+\. )/.test(l);

function negritoLimitado(t) {
  let n = 0;
  return t.replace(/(^|[\s(“"'¿¡])\*([^*\n]*[^*\s\n])\*(?=$|[\s.,!?:;)”"'…👇])/gmu, (m, a, x) => {
    if (!x.trim() || /^\s/.test(x)) return m;
    n += 1;
    return n <= LIMITE_NEGRITO ? `${a}*${x}*` : `${a}${x}`;
  });
}

// Markdown de site → WhatsApp, com espaçamento padronizado
export function formatarWA(entrada, { limitarNegrito = true } = {}) {
  if (entrada == null) return '';
  let t = String(entrada).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  if (ehCodigo(t)) return t.trim();
  // blocos de código: tira as cercas, mantém o conteúdo como texto
  t = t.replace(/```[a-z]*\n?/gi, '').replace(/`([^`\n]+)`/g, '$1');
  const linhas = [];
  for (let l of t.split('\n')) {
    l = l.replace(/[ \t]+$/g, '');
    // linha horizontal (---) vira linha em branco; separador de tabela (|---|---|) some
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(l)) { linhas.push(''); continue; }
    if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l) || /^\s*\|\s*:?-{2,}:?\s*\|\s*$/.test(l)) continue;
    // linha de tabela: vira tópico com as colunas separadas por " · "
    if (/^\s*\|.*\|\s*$/.test(l)) {
      const cel = l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()).filter(Boolean);
      if (cel.length) linhas.push('• ' + cel.join(' · '));
      continue;
    }
    // cabeçalho "# Título" → *Título*
    const h = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/.exec(l);
    if (h) { linhas.push('*' + h[1].replace(/\*+/g, '') + '*'); continue; }
    // tópicos (sem aninhar) e listas numeradas
    const b = /^\s*[-*+•·▪◦‣]\s+(.*)$/.exec(l);
    if (b && !/^\s*\*[^*\s][^*]*\*/.test(l)) { linhas.push('• ' + b[1].trim()); continue; }
    const nm = /^\s*(\d{1,2})[.)]\s+(.*)$/.exec(l);
    if (nm) { linhas.push(nm[1] + '. ' + nm[2].trim()); continue; }
    linhas.push(l.replace(/^\s+/, ''));
  }
  // linha em branco entre um parágrafo e uma lista (e vice-versa)
  const out = [];
  const ehTitulo = (l) => /^[^\p{L}\p{N}*]*\*[^*\n]+\*[^\p{L}\p{N}]*$/u.test(l);   // linha só com *título* (e emoji)
  const doisPontos = (l) => /:\*?_?$/.test(l);   // "Incluso:" / "*Incluso:*" anuncia a lista logo abaixo
  for (const l of linhas) {
    const ant = out.length ? out[out.length - 1] : null;
    // título na 1ª linha: linha em branco depois. Subtítulo no meio (ex.: "📱 *iPhone*"): os passos vêm logo abaixo
    const primeira = out.length === 1;
    if (ant !== null && ant !== '' && l !== '' && !doisPontos(ant) && ((ehTitulo(ant) && primeira) || (!ehTitulo(ant) && ehLista(l) !== ehLista(ant)))) out.push('');
    out.push(l);
  }
  t = out.join('\n');
  // **negrito** / __negrito__ → *negrito*; ~~x~~ → ~x~
  t = t.replace(/(?<![*\w])\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*(?![*\w])/g, '*$1*').replace(/(?<![_\w])__(?=\S)([^_\n]+?)(?<=\S)__(?![_\w])/g, '*$1*').replace(/~~([^~\n]+?)~~/g, '~$1~');
  t = t.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return limitarNegrito ? negritoLimitado(t) : t;
}

// quebra por blocos lógicos (linha em branco); nunca corta no meio de um tópico
export function partesWA(texto, limite = LIMITE_PARTE) {
  const t = formatarWA(texto, { limitarNegrito: false });
  if (t.length <= limite || ehCodigo(t)) return [negritoLimitado(t)];
  const blocos = t.split(/\n\n/);
  const partes = []; let atual = '';
  const fecha = () => { if (atual) partes.push(atual); atual = ''; };
  for (const b of blocos) {
    if (b.length > limite) {   // bloco gigante: quebra por linha
      fecha();
      for (const l of b.split('\n')) { if (atual && (atual + '\n' + l).length > limite) fecha(); atual = atual ? atual + '\n' + l : l; }
      fecha(); continue;
    }
    if (atual && (atual + '\n\n' + b).length > limite) fecha();
    atual = atual ? atual + '\n\n' + b : b;
  }
  fecha();
  // no máximo 3 mensagens: o que sobrar vai junto na última
  if (partes.length > MAX_PARTES) partes.splice(MAX_PARTES - 1, partes.length, partes.slice(MAX_PARTES - 1).join('\n\n'));
  return partes.map(negritoLimitado);   // o limite de negrito vale por mensagem
}

// parâmetro de template da Meta: sem quebra de linha, sem tabulação, no máximo 3 espaços seguidos, nunca vazio
export function paramTemplate(v) {
  const s = String(v == null ? '' : v).replace(/[\n\t\r]+/g, ' ').replace(/ {4,}/g, '   ').trim();
  return s || '-';
}
