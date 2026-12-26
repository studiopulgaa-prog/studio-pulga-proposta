// admin-os.js — Studio OS: menu (sidebar/barra inferior + "Mais"), busca global (Ctrl/Cmd+K), Início (painel do dia),
// Comercial (funil kanban + tabela), Clientes (tabela + ficha), Financeiro e partes novas de Ajustes.
// Dados do servidor entram na tela SOMENTE por textContent. Ações passam por /api/admin (adm) e /api/admin/wa (sessão).
// CPF (11) ou CNPJ (14): máscara, nome do documento e campo com máscara enquanto digita (só números vão ao servidor)
window.spDoc = window.spDoc || (function () {
  var dig = function (v) { return String(v == null ? '' : v).replace(/\D/g, '').slice(0, 14); };
  var junta = function (d, cortes, seps) { var o = '', a = 0; cortes.forEach(function (c, i) { if (d.length > a) o += (i ? seps[i - 1] : '') + d.slice(a, c); a = c; }); return o; };
  var fmt = function (v) { var d = dig(v); return d.length <= 11 ? junta(d, [3, 6, 9, 11], ['.', '.', '-']) : junta(d, [2, 5, 8, 12, 14], ['.', '.', '/', '-']); };
  var tipo = function (v) { var n = dig(v).length; return n === 11 ? 'CPF' : n === 14 ? 'CNPJ' : 'CPF/CNPJ'; };
  var mascarar = function (i) { i.inputMode = 'numeric'; i.maxLength = 18; i.autocomplete = 'off'; i.value = fmt(i.value); i.addEventListener('input', function () { i.value = fmt(i.value); }); return i; };
  // versão escondida para listas: CPF ***.456.***-** · CNPJ 12.***.***/0001-**
  var oculto = function (v) { var d = dig(v); return d.length === 11 ? 'CPF ***.' + d.slice(3, 6) + '.***-**' : d.length === 14 ? 'CNPJ ' + d.slice(0, 2) + '.***.***/' + d.slice(8, 12) + '-**' : ''; };
  return {dig: dig, fmt: fmt, tipo: tipo, mascarar: mascarar, oculto: oculto};
})();
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function E(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function B(c, x, f, rot) { var b = E('button', c, x); b.type = 'button'; if (f) b.addEventListener('click', f); if (rot) b.setAttribute('aria-label', rot); return b; }
  function I(n, sz) { var s = E('span'); s.innerHTML = window.ICO ? ICO(n, sz || 16) : ''; return s.firstChild || E('span'); }   // ícone: SVG fixo do próprio admin (sem dados)
  function BI(c, ico, x, f, rot) { var b = B(c, null, f, rot); if (ico) b.appendChild(I(ico)); if (x) b.appendChild(E('span', null, x)); return b; }
  function limpa(el) { while (el && el.firstChild) el.removeChild(el.firstChild); return el; }
  function msg(t, er) { if (window.histMsg) histMsg(t, er); }
  var EU = function () { return window.SP_USUARIO === 'ju' ? 'ju' : 'isaque'; };
  var NOMES = {isaque: 'Isaque', ju: 'Ju'};
  var brl = function (v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2}); };
  var brl0 = function (v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', {maximumFractionDigits: 0}); };
  var DIA = 864e5;
  function rel(iso) {
    var t = Date.parse(iso || ''); if (!isFinite(t)) return '';
    var d = Date.now() - t, m = Math.round(d / 6e4);
    if (m < 1) return 'agora'; if (m < 60) return 'há ' + m + ' min';
    var h = Math.round(m / 60); if (h < 24) return 'há ' + h + ' h';
    var dd = Math.round(h / 24); if (dd < 30) return 'há ' + dd + (dd === 1 ? ' dia' : ' dias');
    return new Date(t).toLocaleDateString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit'});
  }
  function espera(min) { if (min < 60) return min + ' min'; var h = Math.floor(min / 60); return h < 48 ? h + ' h' : Math.floor(h / 24) + ' dias'; }
  function wa(acao, dados) {
    var h = {'Content-Type': 'application/json'}; if (typeof TOKEN !== 'undefined' && TOKEN) h.Authorization = 'Bearer ' + TOKEN;
    return fetch('/api/admin/wa', {method: 'POST', credentials: 'same-origin', headers: h, body: JSON.stringify(Object.assign({acao: acao}, dados || {}))})
      .then(function (r) { if (r.status === 401) { if (window.logout) logout(true); return {ok: false, erro: 'sessão expirada'}; } if (r.status === 403) return {ok: false, erro: 'sem permissão'}; return r.json().catch(function () { return {ok: false, erro: 'resposta inválida'}; }); })
      .catch(function () { return {ok: false, erro: 'sem conexão'}; });
  }
  function sk(box, n, cls) { limpa(box); for (var i = 0; i < (n || 3); i++) box.appendChild(E('span', 'os-sk' + (cls ? ' ' + cls : ''), '')); }
  function vazio(box, t, sub) { var v = E('div', 'os-vazio'); v.appendChild(E('b', null, t)); if (sub) v.appendChild(document.createTextNode(sub)); box.appendChild(v); return v; }
  function erro(box, t, re) { var e = E('div', 'os-erro'); e.appendChild(E('span', null, t)); if (re) e.appendChild(B('os-btn sm', 'Tentar de novo', re)); box.appendChild(e); }
  function cab(sec, titulo, sub, acoes) {
    var hd = E('div', 'scr-hd'); var d = E('div');
    if (sub) d.appendChild(E('span', 'mk', sub));
    d.appendChild(E('h1', 'tt', titulo)); hd.appendChild(d);
    var ac = E('div', 'os-hd-ac'); (acoes || []).forEach(function (a) { if (a) ac.appendChild(a); }); hd.appendChild(ac);
    sec.appendChild(hd); return hd;
  }
  function kpi(box, rot, val, extras, clk) {
    var k = clk ? B('os-kpi clk', null, clk) : E('div', 'os-kpi'); k.appendChild(E('span', null, rot)); k.appendChild(E('b', null, val));
    var sm = E('small'); (extras || []).forEach(function (x) { if (x) sm.appendChild(x); }); k.appendChild(sm);
    box.appendChild(k); return k;
  }
  function tendencia(atual, ant) {
    if (ant == null || !(ant > 0)) return E('span', null, 'sem base no mês anterior');
    var p = Math.round((atual - ant) / ant * 100), s = E('span', p >= 0 ? 'up' : 'dn', (p >= 0 ? '▲ ' : '▼ ') + Math.abs(p) + '%');
    s.setAttribute('aria-label', (p >= 0 ? 'alta de ' : 'queda de ') + Math.abs(p) + '% em relação ao mesmo período do mês anterior'); return s;
  }
  function barra(k, p) { var b = E('div', 'bar'); var i = E('i'); i.style.width = Math.max(0, Math.min(100, p)) + '%'; b.appendChild(i); k.appendChild(b); b.setAttribute('role', 'img'); b.setAttribute('aria-label', Math.round(p) + '% da meta'); }

  // ================= menu, perfil, "Mais" =================
  function perfil() {
    var ju = EU() === 'ju';
    document.querySelectorAll('[data-perfil="isaque"]').forEach(function (el) { el.style.display = ju ? 'none' : ''; });
    var eu = $('osEu'); if (eu) {
      limpa(eu); var et = E('div', 'os-eu-t'); et.appendChild(E('span', null, 'Conectado como ')); et.appendChild(E('b', null, NOMES[EU()])); eu.appendChild(et);
      // a Ju não tem Ajustes: no computador, o "Sair" fica aqui embaixo do menu
      if (ju) { var s = BI('os-btn sm os-sair', 'logout', 'Sair', function () { if (window.logout) logout(); }, 'Sair deste aparelho'); s.id = 'osSair'; eu.appendChild(s); }
    }
    document.body.classList.toggle('os-ju', ju);
  }
  window.osMais = function () {
    var f = E('div', 'os-dr-fundo on'), sh = E('div', 'os-sheet'); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'Mais opções');
    var it = function (ico, t, fn) { var b = BI('', ico, t, function () { fecha(); fn(); }); sh.appendChild(b); };
    it('search', 'Buscar', abreBusca);
    it('plus', 'Nova proposta', function () { irPara('nova'); });
    if (EU() === 'isaque') { it('money', 'Financeiro', function () { irPara('fin'); }); it('edit', 'Conteúdo', function () { irPara('conteudo'); }); it('mail', 'E-mails', function () { irPara('emails'); }); it('gear', 'Ajustes', function () { irPara('ajustes'); }); }
    it('help', 'Ajuda', function () { irPara('ajuda'); });
    it('chat', 'Abrir o app de atendimento', function () { location.href = '/atendimento.html'; });
    it('logout', 'Sair (' + NOMES[EU()] + ')', function () { if (window.logout) logout(); });
    document.body.appendChild(f); document.body.appendChild(sh);
    requestAnimationFrame(function () { sh.classList.add('on'); var b0 = sh.querySelector('button'); if (b0) b0.focus(); });
    f.addEventListener('click', fecha);
    var esc = function (e) { if (e.key === 'Escape') fecha(); }; document.addEventListener('keydown', esc);
    function fecha() { document.removeEventListener('keydown', esc); sh.remove(); f.remove(); var m = document.querySelector('#navApp [data-nav="mais"]'); if (m) m.focus(); }
  };

  // ================= busca global =================
  var K = {box: null, t: null, sel: 0, itens: []};
  function abreBusca() {
    if (!K.box) {
      K.box = E('div', 'os-k'); K.box.setAttribute('role', 'dialog'); K.box.setAttribute('aria-modal', 'true'); K.box.setAttribute('aria-label', 'Buscar');
      var bx = E('div', 'os-k-box'); var ln = E('div', 'os-k-in'); ln.appendChild(I('search', 18));
      var inp = E('input'); inp.type = 'search'; inp.placeholder = 'Buscar clientes, propostas e conversas'; inp.setAttribute('aria-label', 'Buscar'); inp.id = 'osKIn'; ln.appendChild(inp);
      ln.appendChild(B('os-btn sm', 'Esc', fechaBusca, 'Fechar busca'));
      bx.appendChild(ln); var res = E('div', 'os-k-res'); res.id = 'osKRes'; res.setAttribute('role', 'listbox'); bx.appendChild(res); K.box.appendChild(bx);
      K.box.addEventListener('click', function (e) { if (e.target === K.box) fechaBusca(); });
      inp.addEventListener('input', function () { clearTimeout(K.t); var q = inp.value.trim(); K.t = setTimeout(function () { buscar(q); }, 220); });
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); K.sel = Math.max(0, Math.min(K.itens.length - 1, K.sel + (e.key === 'ArrowDown' ? 1 : -1))); marca(); }
        else if (e.key === 'Enter' && K.itens[K.sel]) { e.preventDefault(); K.itens[K.sel].click(); }
        else if (e.key === 'Escape') fechaBusca();
      });
      document.body.appendChild(K.box);
    }
    K.box.classList.add('on'); var inp2 = $('osKIn'); inp2.value = ''; buscar(''); setTimeout(function () { inp2.focus(); }, 0);
  }
  function fechaBusca() { if (K.box) K.box.classList.remove('on'); }
  function marca() { K.itens.forEach(function (b, i) { b.classList.toggle('on', i === K.sel); b.setAttribute('aria-selected', i === K.sel ? 'true' : 'false'); }); if (K.itens[K.sel]) K.itens[K.sel].scrollIntoView({block: 'nearest'}); }
  function buscar(q) {
    var res = $('osKRes'); limpa(res); K.itens = []; K.sel = 0;
    var grupo = function (t) { res.appendChild(E('div', 'os-k-g', t)); };
    var item = function (t, sub, fn) { var b = B('os-k-i', null, function () { fechaBusca(); fn(); }); b.setAttribute('role', 'option'); b.appendChild(E('span', null, t)); if (sub) b.appendChild(E('small', null, sub)); res.appendChild(b); K.itens.push(b); };
    if (q.length < 2) {
      grupo('Atalhos');
      item('Nova proposta', 'Comercial', function () { irPara('nova'); });
      item('Atendimento', 'conversas do WhatsApp', function () { irPara('atend'); });
      item('Clientes', '', function () { irPara('clientes'); });
      item('Ajuda', 'como usar cada tela', function () { irPara('ajuda'); });
      if (EU() === 'isaque') item('Financeiro', 'cobranças e régua', function () { irPara('fin'); });
      marca(); return;
    }
    // propostas carregadas: resposta na hora; o servidor completa com clientes e conversas
    var nq = norm(q), loc = (window._lista || []).filter(function (p) { return norm(p.cliente).indexOf(nq) > -1; }).slice(0, 6);
    if (loc.length) { grupo('Propostas'); loc.forEach(function (p) { item(p.cliente, rotStatus(p), function () { irPara('propostas'); abreProposta(p.id); }); }); }
    var ld = E('div', 'os-k-g', 'Buscando…'); res.appendChild(ld); marca();
    wa('busca', {q: q}).then(function (r) {
      if ($('osKIn').value.trim() !== q) return;
      ld.remove();
      r.clientes = r.clientes || []; r.conversas = r.conversas || [];
      if (!r.ok) { res.appendChild(E('div', 'os-k-g', 'Não foi possível buscar: ' + (r.erro || ''))); return; }
      if (r.clientes.length) { grupo('Clientes'); r.clientes.forEach(function (c) { item(c.nome, c.status, function () { osFicha(c.id); }); }); }
      if (r.conversas.length) { grupo('Conversas'); r.conversas.forEach(function (c) { item(c.nome || 'Contato', c.modo === 'humano' ? 'com a equipe' : 'com a IA', function () { irPara('atend'); setTimeout(function () { if (window.atApp) atApp.abrir(c.id); }, 50); }); }); }
      var ja = {}; loc.forEach(function (p) { ja[p.id] = 1; });
      var pr = (r.propostas || []).filter(function (p) { return !ja[p.id]; });
      if (pr.length) { grupo('Propostas (todas)'); pr.forEach(function (p) { item(p.cliente, p.status, function () { carregaPropostas().then(function () { irPara('propostas'); abreProposta(p.id); }); }); }); }
      if (!K.itens.length) res.appendChild(E('div', 'os-vazio', 'Nada encontrado para "' + q + '".'));
      marca();
    });
  }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K') && $('adminWrap') && $('adminWrap').style.display === 'block') { e.preventDefault(); abreBusca(); }
  });

  // ================= dados de propostas (para Início e Comercial) =================
  var KB = {lista: null, t: 0, conversa: {}, view: 'kanban', filtros: {nicho: 'todos', periodo: 'tudo', quentes: false, antigas: false}};
  function carregaPropostas(forca) {
    if (!forca && KB.lista && Date.now() - KB.t < 60000) return Promise.resolve(KB.lista);
    return Promise.all([adm('listar2', {limite: 200, testes: false}), adm('funil', {}).catch(function () { return {ok: false}; })]).then(function (rs) {
      if (rs[0] && rs[0].ok) { KB.lista = rs[0].lista || []; KB.t = Date.now(); }
      KB.conversa = {}; if (rs[1] && rs[1].ok) (rs[1].lista || []).forEach(function (x) { KB.conversa[x.id] = x.em_conversa_em; });
      return KB.lista || [];
    });
  }
  var ab = function (p) { return Number((p.acs || {}).aberturas || 0); };
  var ultimoAcesso = function (p) { return (p.acs || {}).ultimo || null; };
  var ultimaAcao = function (p) { var L = [p.criado_em, ultimoAcesso(p), p.follow_em, KB.conversa[p.id], p.escolha && p.escolha.em].map(function (x) { return Date.parse(x || '') || 0; }); return Math.max.apply(null, L); };
  function etapa(p) {
    if (p.follow === 'fechou') return 'fechou';
    if (p.follow === 'perdido' || p.status === 'cancelada' || p.status === 'expirada') return 'perdida';
    if (KB.conversa[p.id] || p.follow === 'escolheu' || p.follow === 'nao_decidiu') return 'conversa';
    if (ab(p) > 0) return 'abriu';
    return 'enviada';
  }
  function inicioEtapa(p, e) {
    var x = e === 'fechou' ? p.follow_em : e === 'perdida' ? (p.follow === 'perdido' ? p.follow_em : p.cancelada_em || p.expira_em) : e === 'conversa' ? (KB.conversa[p.id] || p.follow_em || (p.escolha && p.escolha.em)) : e === 'abriu' ? ((p.acs || {}).primeiro || ultimoAcesso(p)) : p.criado_em;
    return Date.parse(x || p.criado_em) || Date.now();
  }
  var quente = function (p) { var e = etapa(p); return (e === 'abriu' || e === 'conversa') && ab(p) >= 2 && Date.now() - (Date.parse(ultimoAcesso(p) || '') || 0) <= 14 * DIA; };
  var antiga = function (p) { var e = etapa(p); return e !== 'fechou' && e !== 'perdida' && Date.now() - ultimaAcao(p) > 30 * DIA; };
  function rotStatus(p) { return {enviada: 'Enviada', abriu: 'Abriu', conversa: 'Em conversa', fechou: 'Fechou', perdida: p.follow === 'perdido' ? 'Perdida' : p.status === 'cancelada' ? 'Cancelada' : 'Expirada'}[etapa(p)]; }
  function valorDe(p) {
    if (p.escolha && p.escolha.valor) return p.escolha.valor;
    if (p.tipo === 'cardapio') return 'Cardápio';
    var v = [p.v1, p.v2, p.v3].filter(function (x, i) { return x && (!p.planos || p.planos[i] !== false); });
    return v.length ? 'R$ ' + v[0] + (v.length > 1 ? ' a ' + v[v.length - 1] : '') + '/mês' : '';
  }
  var NICHO = {arquiteto: 'Arquiteto', loja: 'Loja', construtora: 'Construtora', outro: 'Outro'};

  // ================= Início =================
  var INI = {d: null, t: 0, ativ: null};
  function osInicio() {
    var sc = $('scrInicio'); if (!sc) return;
    if (!$('osIni')) { var old = E('div'); old.style.display = 'none'; old.id = 'osIniVelho'; while (sc.firstChild) old.appendChild(sc.firstChild); sc.appendChild(old); var n = E('div'); n.id = 'osIni'; sc.appendChild(n); }
    var velho = $('osIniVelho');   // blocos antigos que continuam úteis (follow-up e e-mails) são reaproveitados
    ['inAtencao', 'inEmails'].forEach(function (id) { var e = $(id); if (e && !velho.contains(e)) velho.appendChild(e); });
    var w = limpa($('osIni')), h = new Date().getHours(), dt = new Date().toLocaleDateString('pt-BR', {timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long'});
    cab(w, (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + ', ' + NOMES[EU()], dt.charAt(0).toUpperCase() + dt.slice(1), [BI('os-btn pri', 'plus', 'Nova proposta', function () { irPara('nova'); })]);
    var kp = E('div', 'os-kpis'); kp.id = 'osIniK'; w.appendChild(kp); for (var i = 0; i < (EU() === 'isaque' ? 4 : 2); i++) kp.appendChild(E('span', 'os-sk k', ''));
    var g = E('div', 'os-g2'); w.appendChild(g);
    var c1 = E('div'), c2 = E('div'); g.appendChild(c1); g.appendChild(c2);
    var bloco = function (id, t) { var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, t)); var sp = E('span', null, ''); sp.id = id + 'N'; hd.appendChild(sp); c1.appendChild(hd); var b = E('div'); b.id = id; c1.appendChild(b); sk(b, 2); return b; };
    if (EU() === 'isaque') bloco('osPend', 'Pendências de cadastro e plano');
    bloco('osPendCad', 'Pendências de cadastro');
    bloco('osResp', 'Precisam de resposta');
    if (EU() === 'isaque') bloco('osCob', 'Cobranças');
    bloco('osQuentes', 'Propostas quentes');
    var hf = E('div', 'os-blk-hd'); hf.appendChild(E('h2', null, 'Follow-up de propostas')); c1.appendChild(hf); if ($('inAtencao')) c1.appendChild($('inAtencao'));
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Atividade recente')); c2.appendChild(hd);
    var at = E('div', 'os-list'); at.id = 'osAtiv'; at.style.padding = '10px 14px'; c2.appendChild(at); sk(at, 5);
    if (EU() === 'isaque' && $('inEmails')) { var he = E('div', 'os-blk-hd'); he.appendChild(E('h2', null, 'E-mails desta semana')); c2.appendChild(he); c2.appendChild($('inEmails')); }
    Promise.all([wa('inicio'), carregaPropostas(), adm('atividades', {limite: 20}).catch(function () { return {ok: false}; })]).then(function (rs) {
      INI.d = rs[0]; desenhaInicio(rs[0], rs[1], rs[2] && rs[2].ok ? rs[2].lista : []);
    });
    wa('pend_abertas').then(desenhaPendCad);
    carregaRest().then(function () { if (window.renderInicioFollow) renderInicioFollow(); });
  }
  function lista5(box, itens, desenha, verTodos, vazioT) {
    limpa(box); var L = E('div', 'os-list'); box.appendChild(L);
    if (!itens.length) { vazio(L, vazioT[0], vazioT[1]); return; }
    itens.slice(0, 5).forEach(function (x) { L.appendChild(desenha(x)); });
    if (itens.length > 5 && verTodos) L.appendChild(B('os-mais', 'Ver todos (' + itens.length + ')', verTodos));
  }
  function li(t, sub, dir, badge, fn) {
    var r = fn ? B('os-li', null, fn) : E('div', 'os-li'); var g = E('div', 'g'); g.appendChild(E('b', null, t)); if (sub) g.appendChild(E('span', null, sub)); r.appendChild(g);
    if (badge) r.appendChild(badge); if (dir) r.appendChild(E('span', 'r', dir)); return r;
  }
  // pendências do Isaque: "Confirme o plano de X", cliente-rascunho da Clicksign, pedido fora do plano, dúvida sobre o plano
  var PEND_T = {plano_a_confirmar: ['Plano a confirmar', 'al'], contrato: ['Contrato', 'br'], fora_do_plano: ['Fora do plano', 'er'], duvida_plano: ['Dúvida sobre o plano', 'al'], duvida_conteudo: ['Dúvida de conteúdo', 'al']};
  function desenhaPend(P, todos) {
    var bx = $('osPend'); if (!bx) return;
    var hdP = bx.previousSibling; $('osPendN').textContent = P.length ? String(P.length) : '';
    bx.style.display = P.length ? '' : 'none'; if (hdP) hdP.style.display = P.length ? '' : 'none';
    limpa(bx); if (!P.length) return;
    var L = E('div', 'os-list'); bx.appendChild(L);
    (todos ? P : P.slice(0, 5)).forEach(function (x) {
      var t = PEND_T[x.tipo] || ['Pendência', ''], row = E('div', 'os-li os-pend');
      var abre = x.cliente_id ? function () { osFicha(x.cliente_id); } : x.conversa_id ? function () { irPara('atend'); setTimeout(function () { if (window.atApp) atApp.abrir(x.conversa_id); }, 60); } : null;
      var m = abre ? B('os-pend-m', null, abre) : E('div', 'os-pend-m');
      var g = E('div', 'g'); g.appendChild(E('b', null, String(x.resumo || t[0]).slice(0, 220))); g.appendChild(E('span', null, (x.cliente ? x.cliente + ' · ' : '') + rel(x.em))); m.appendChild(g); row.appendChild(m);
      row.appendChild(E('span', 'os-b ' + t[1], t[0]));
      var rb = B('os-btn sm', 'Resolvido', function () {
        rb.disabled = true;
        wa('alerta_resolver', {id: x.id}).then(function (r) { if (!r.ok) { rb.disabled = false; msg(r.erro || 'Não foi possível resolver.', true); return; } P.splice(P.indexOf(x), 1); desenhaPend(P, todos); msg('Pendência resolvida.'); });
      }, 'Marcar como resolvida: ' + String(x.resumo || t[0]).slice(0, 80));
      row.appendChild(rb); L.appendChild(row);
    });
    if (P.length > 5 && !todos) L.appendChild(B('os-mais', 'Ver todas (' + P.length + ')', function () { desenhaPend(P, true); }));
  }
  function desenhaInicio(d, props, ativProps) {
    var kp = limpa($('osIniK')); if (!kp) return;
    var ok = !!(d && d.ok && d.kpi);
    var mes0 = new Date(); mes0 = new Date(mes0.getFullYear(), mes0.getMonth(), 1).getTime();
    var ativas = props.filter(function (p) { return p.status === 'ativa'; }), abertas = ativas.filter(function (p) { return ab(p) > 0; });
    var fechadas = props.filter(function (p) { return p.follow === 'fechou' && Date.parse(p.follow_em || '') >= mes0; });
    var enviadasMes = props.filter(function (p) { return Date.parse(p.criado_em) >= mes0; }).length;
    if (EU() === 'isaque') {
      var F = ok && d.financeiro;
      if (F && !F.erro) {
        var k1 = kpi(kp, 'Recebido no mês', brl0(F.recebido), [tendencia(F.recebido, F.recebido_ant), F.meta ? E('span', null, 'meta ' + brl0(F.meta)) : B('os-lnk-s', 'definir meta', function () { irPara('ajustes'); })], function () { irPara('fin'); });
        if (F.meta) barra(k1, F.recebido / F.meta * 100);
        kpi(kp, 'Em aberto · atrasado', brl0(F.aberto), [E('span', F.atrasado ? 'dn' : null, F.atrasado ? brl0(F.atrasado) + ' atrasado (' + F.n_atrasadas + ')' : 'nada atrasado'), F.pausados ? E('span', 'dn', F.pausados + ' pausado(s)') : null], function () { irPara('fin'); });
      } else {
        kpi(kp, 'Recebido no mês', '—', [E('span', null, (F && F.erro) || 'Asaas indisponível')]);
        kpi(kp, 'Em aberto · atrasado', '—', [E('span', null, 'conecte o Asaas em Ajustes')]);
      }
    }
    var meta = ok && d.metas && d.metas.fechadas_mes;
    var k3 = kpi(kp, 'Propostas no mês', fechadas.length + ' fechada' + (fechadas.length === 1 ? '' : 's'), [E('span', null, ativas.length + ' ativas · ' + abertas.length + ' abertas'), E('span', null, (enviadasMes ? Math.round(fechadas.length / enviadasMes * 100) : 0) + '% de conversão'), meta ? E('span', null, 'meta ' + meta) : null], function () { irPara('propostas'); });
    if (meta) barra(k3, fechadas.length / meta * 100);
    kpi(kp, 'Conversas aguardando', ok ? String(d.kpi.aguardando) : '—', [E('span', ok && d.kpi.aguardando ? 'dn' : null, ok ? (d.kpi.nao_lidas + ' não lida' + (d.kpi.nao_lidas === 1 ? '' : 's')) : (d && d.erro) || 'sem dados')], function () { irPara('atend'); });
    desenhaPend(ok && Array.isArray(d.pendencias) ? d.pendencias : [], false);
    // precisam de resposta
    var R = ok ? d.responder || [] : [];
    $('osRespN').textContent = R.length ? String(R.length) : '';
    if (!ok) { limpa($('osResp')); erro($('osResp'), 'Atendimento: ' + ((d && d.erro) || 'sem resposta'), osInicio); }
    else lista5($('osResp'), R, function (c) {
      var bd = E('span', 'os-b ' + (c.esperando_min > 60 ? 'er' : 'al'), 'esperando ' + espera(c.esperando_min));
      return li(c.nome + (c.cliente ? ' · ' + c.cliente : ''), c.atendente ? 'com ' + NOMES[c.atendente] : 'sem dono', null, bd, function () { irPara('atend'); setTimeout(function () { if (window.atApp) atApp.abrir(c.id); }, 60); });
    }, function () { irPara('atend'); }, ['Ninguém esperando resposta.', 'As conversas com a IA não aparecem aqui.']);
    // cobranças
    if (EU() === 'isaque' && $('osCob')) {
      var F2 = ok && d.financeiro, fila = F2 && !F2.erro ? F2.fila || [] : [];
      $('osCobN').textContent = fila.length ? String(fila.length) : '';
      if (F2 && F2.erro) { limpa($('osCob')); erro($('osCob'), F2.erro); }
      else lista5($('osCob'), fila, function (x) {
        var T = {vence_hoje: ['Vence hoje', 'al'], atrasada: ['Atrasada ' + x.dias + ' dia' + (x.dias === 1 ? '' : 's'), 'er'], aviso_pausa: ['Aviso de pausa enviado (D+5)', 'er'], pausado: ['Pausado', 'er']}[x.tipo];
        return li(x.cliente, x.valor || '', null, E('span', 'os-b ' + T[1], T[0]), function () { osFicha(x.cliente_id); });
      }, function () { irPara('fin'); }, ['Nenhuma cobrança pedindo atenção hoje.', '']);
    }
    // propostas quentes (sem itens parados há mais de 30 dias)
    var hoje0 = new Date(); hoje0.setHours(0, 0, 0, 0);
    var Q = props.filter(function (p) {
      if (antiga(p) || p.status !== 'ativa') return false;
      var vence = Date.parse(p.expira_em) - hoje0.getTime();
      return quente(p) || (vence >= 0 && vence < 2 * DIA && etapa(p) !== 'fechou');
    }).sort(function (a, b) { return Date.parse(a.expira_em) - Date.parse(b.expira_em); });
    $('osQuentesN').textContent = Q.length ? String(Q.length) : '';
    lista5($('osQuentes'), Q, function (p) {
      var vence = Date.parse(p.expira_em) - hoje0.getTime(), vb = vence < DIA ? 'Vence hoje' : vence < 2 * DIA ? 'Vence amanhã' : null;
      return li(p.cliente, ab(p) + ' abertura' + (ab(p) === 1 ? '' : 's') + ' · ' + rel(ultimoAcesso(p) || p.criado_em), null, E('span', 'os-b ' + (vb ? 'al' : 'br'), vb || 'Quente'), function () { irPara('propostas'); abreProposta(p.id); });
    }, function () { KB.filtros.quentes = true; irPara('propostas'); }, ['Nenhuma proposta quente agora.', 'Aparecem as que abriram 2+ vezes nos últimos 14 dias ou vencem até amanhã.']);
    // atividade recente (propostas + WhatsApp + pagamentos)
    var A = [];
    (ativProps || []).forEach(function (a) { if (/^\s*(teste|zz)/i.test(a.cliente || '')) return; A.push({em: a.em, t: a.cliente, s: a.tipo === 'escolheu_plano' ? 'Escolheu ' + (a.detalhe || 'um plano') : a.tipo === 'clicou_whatsapp' ? 'Clicou no WhatsApp' : a.tipo === 'viu_plano' ? 'Viu o plano ' + (a.detalhe || '') : a.tipo === 'viu_aba' ? 'Viu uma aba' : 'Abriu a proposta', c: a.tipo === 'escolheu_plano' ? 'ok' : '', f: function () { irPara('propostas'); abreProposta(a.id); }}); });
    (ok ? d.atividade || [] : []).forEach(function (x) { A.push({em: x.em, t: x.titulo, s: x.tipo === 'pagamento' ? 'Pagamento' : 'WhatsApp', c: x.tipo === 'pagamento' ? 'ok' : 'br', f: x.conversa_id ? function () { irPara('atend'); setTimeout(function () { atApp.abrir(x.conversa_id); }, 60); } : x.cliente_id ? function () { osFicha(x.cliente_id); } : null}); });
    A.sort(function (a, b) { return String(b.em).localeCompare(String(a.em)); });
    var at = limpa($('osAtiv'));
    if (!A.length) { vazio(at, 'Sem atividade recente.'); return; }
    var tl = E('div', 'os-tl'); at.appendChild(tl);
    A.slice(0, 12).forEach(function (x) { var i = E('div', 'os-tl-i ' + (x.c || '')); var t = x.f ? B('os-tl-lnk', null, x.f) : E('div'); t.appendChild(E('b', null, x.t)); t.appendChild(E('span', null, x.s + ' · ' + rel(x.em))); i.appendChild(t); tl.appendChild(i); });
  }

  // ================= Comercial (funil) =================
  var ETAPAS = [['enviada', 'Enviada'], ['abriu', 'Abriu'], ['conversa', 'Em conversa'], ['fechou', 'Fechou'], ['perdida', 'Perdida/Expirada']];
  function osComercial() {
    var sc = $('secHist'); if (!sc) return;
    var pwl = sc.querySelector('.pw-l'); if (!pwl) return;
    if (!$('osCom')) {
      var hdOld = pwl.querySelector('.scr-hd'); if (hdOld) hdOld.classList.add('os-velho-hd');
      var w = E('div'); w.id = 'osCom'; pwl.insertBefore(w, pwl.firstChild);
      var st = E('style'); st.textContent = '#secHist.os-fn .pw-l>*:not(#osCom){display:none;}#secHist.os-fn .pw{display:block;}#secHist .os-velho-hd{display:none;}' +
        '@media (min-width:1100px){#secHist.os-fn .pw-r{position:fixed;top:0;right:0;bottom:0;width:min(560px,100%);z-index:181;background:var(--bg);box-shadow:var(--sh2);transform:translateX(100%);transition:transform .2s ease;overflow:auto;padding:64px 20px 24px;display:block;}' +
        'body.os-det-on #secHist.os-fn .pw-r{transform:none;}body.os-det-on #osDrX{display:flex;position:fixed;top:12px;right:16px;z-index:182;}}#osDrX{display:none;}' +
        '#secHist.os-fn .pw-l{max-width:none;}';
      document.head.appendChild(st);
      var fundo = E('div', 'os-dr-fundo'); fundo.id = 'osDrF'; fundo.addEventListener('click', fechaDrawer); document.body.appendChild(fundo);
      var x = BI('os-btn', 'x', 'Fechar', fechaDrawer, 'Fechar detalhe'); x.id = 'osDrX'; document.body.appendChild(x);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('os-det-on')) fechaDrawer(); });
    }
    sc.classList.toggle('os-fn', KB.view !== 'lista');
    if (KB.view === 'lista') { comCab($('osCom')); return; }
    var w2 = $('osCom'); comCab(w2);
    var corpo = E('div'); corpo.id = 'osComCorpo'; w2.appendChild(corpo); sk(corpo, 4);
    carregaPropostas().then(function () { desenhaFunil(); });
  }
  function comCab(w) {
    limpa(w);
    var vw = E('div', 'segm'); vw.setAttribute('role', 'group'); vw.setAttribute('aria-label', 'Visão'); vw.style.minWidth = '240px';
    [['kanban', 'Funil'], ['tabela', 'Tabela'], ['lista', 'Histórico']].forEach(function (x) { var b = B(KB.view === x[0] ? 'on' : '', x[1], function () { KB.view = x[0]; fechaDrawer(); osComercial(); if (x[0] === 'lista' && window.irPara) { /* lista antiga já está na tela */ } }); b.setAttribute('aria-pressed', KB.view === x[0] ? 'true' : 'false'); vw.appendChild(b); });
    // Lixeira: reaproveita a do Histórico (ver e restaurar; "Apagar de vez" é só do Isaque)
    var lx = BI('os-btn', 'trash', 'Lixeira', function () { var b = $('btnLixeira'); if (b) b.click(); }, 'Lixeira (ver e restaurar propostas)'); lx.id = 'osLixeira';
    cab(w, 'Comercial', 'Propostas em funil', [vw, lx, BI('os-btn pri', 'plus', 'Nova proposta', function () { irPara('nova'); })]);
    if (KB.view === 'lista') { var old = $('secHist').querySelector('.os-velho-hd'); if (old) old.style.display = 'none'; }
  }
  // quando o Histórico recarrega (restaurar da Lixeira, cancelar, mover etc.), o funil recarrega junto
  if (typeof window.carregarHistorico === 'function') {
    var cHist = window.carregarHistorico;
    window.carregarHistorico = function () {
      return Promise.resolve(cHist.apply(this, arguments)).then(function (r) {
        if ($('osComCorpo') && $('secHist').classList.contains('on')) { KB.t = 0; carregaPropostas(true).then(desenhaFunil); } else KB.t = 0;
        return r;
      });
    };
  }
  function filtrados() {
    var f = KB.filtros, lim = {d30: 30, d90: 90}[f.periodo];
    return (KB.lista || []).filter(function (p) {
      if (f.nicho !== 'todos' && (p.nicho || 'outro') !== f.nicho) return false;
      if (lim && Date.now() - Date.parse(p.criado_em) > lim * DIA) return false;
      if (f.antigas) return antiga(p);
      if (antiga(p)) return false;
      if (f.quentes && !quente(p)) return false;
      var e = etapa(p); if ((e === 'fechou' || e === 'perdida') && !lim && Date.now() - inicioEtapa(p, e) > 60 * DIA) return false;
      return true;
    });
  }
  function desenhaFunil() {
    var w = limpa($('osComCorpo')); if (!w) return;
    if (!KB.lista) { erro(w, 'Não foi possível carregar as propostas.', function () { carregaPropostas(true).then(desenhaFunil); }); return; }
    var f = KB.filtros, ch = E('div', 'os-chips'); ch.setAttribute('role', 'group'); ch.setAttribute('aria-label', 'Filtros');
    var chip = function (t, on, fn) { var b = B('os-chip' + (on ? ' on' : ''), t, fn); b.setAttribute('aria-pressed', on ? 'true' : 'false'); ch.appendChild(b); };
    [['todos', 'Todos os nichos'], ['arquiteto', 'Arquiteto'], ['loja', 'Loja'], ['construtora', 'Construtora'], ['outro', 'Outro']].forEach(function (x) { chip(x[1], f.nicho === x[0], function () { f.nicho = x[0]; desenhaFunil(); }); });
    [['tudo', 'Todo o período'], ['d30', '30 dias'], ['d90', '90 dias']].forEach(function (x) { chip(x[1], f.periodo === x[0], function () { f.periodo = x[0]; desenhaFunil(); }); });
    chip('Só quentes', f.quentes, function () { f.quentes = !f.quentes; f.antigas = false; desenhaFunil(); });
    chip('Antigas (+30 dias)', f.antigas, function () { f.antigas = !f.antigas; f.quentes = false; desenhaFunil(); });
    w.appendChild(ch);
    var L = filtrados();
    // conversão por etapa e tempo médio até fechar
    var tot = L.length, abr = L.filter(function (p) { return ab(p) > 0 || ['conversa', 'fechou'].indexOf(etapa(p)) > -1; }).length, conv = L.filter(function (p) { var e = etapa(p); return e === 'conversa' || e === 'fechou'; }).length, fe = L.filter(function (p) { return etapa(p) === 'fechou'; });
    var pc = function (a, b) { return b ? Math.round(a / b * 100) + '%' : '—'; };
    var tm = fe.length ? Math.round(fe.reduce(function (a, p) { return a + (inicioEtapa(p, 'fechou') - Date.parse(p.criado_em)); }, 0) / fe.length / DIA) : null;
    var fu = E('div', 'os-funil');
    [['Propostas', String(tot)], ['Abriram', pc(abr, tot)], ['Em conversa', pc(conv, abr)], ['Fecharam', pc(fe.length, conv)], ['Tempo médio até fechar', tm == null ? '—' : tm + ' dia' + (tm === 1 ? '' : 's')]].forEach(function (x) { var d = E('div'); d.appendChild(E('span', null, x[0])); d.appendChild(E('b', null, x[1])); fu.appendChild(d); });
    w.appendChild(fu);
    if (!L.length) { vazio(w, f.antigas ? 'Nenhuma proposta parada há mais de 30 dias.' : 'Nenhuma proposta neste filtro.', 'Troque os filtros acima.'); return; }
    if (KB.view === 'tabela') return tabelaCom(w, L);
    var kb = E('div', 'os-kb'); w.appendChild(kb);
    ETAPAS.forEach(function (e) {
      var col = E('section', 'os-kc'); col.setAttribute('aria-label', e[1]);
      var Le = L.filter(function (p) { return etapa(p) === e[0]; }).sort(function (a, b) { return ultimaAcao(b) - ultimaAcao(a); });
      var hd = E('div', 'os-kc-hd'); hd.appendChild(E('b', null, e[1])); hd.appendChild(E('span', null, String(Le.length))); col.appendChild(hd);
      var bd = E('div', 'os-kc-bd'); col.appendChild(bd);
      if (!Le.length) bd.appendChild(E('div', 'os-vazio', '—'));
      Le.forEach(function (p) { bd.appendChild(cartao(p, e[0])); });
      kb.appendChild(col);
    });
  }
  function cartao(p, e) {
    var c = B('os-card' + (window.DET_ID_OS === p.id ? ' sel' : ''), null, function () { abreProposta(p.id); });
    c.appendChild(E('span', 't', p.cliente));
    var m = E('span', 'm'); m.appendChild(E('span', null, NICHO[p.nicho] || 'Outro')); var v = valorDe(p); if (v) m.appendChild(E('span', null, '· ' + v)); c.appendChild(m);
    var dias = Math.floor((Date.now() - inicioEtapa(p, e)) / DIA), m2 = E('span', 'm');
    if (e !== 'fechou' && e !== 'perdida') { var cl = dias > 14 ? 'er' : dias > 7 ? 'al' : ''; m2.appendChild(E('span', 'os-b ' + cl, dias + (dias === 1 ? ' dia' : ' dias') + ' na etapa')); }
    m2.appendChild(E('span', null, ab(p) + ' abertura' + (ab(p) === 1 ? '' : 's'))); c.appendChild(m2);
    c.appendChild(E('span', 'm', 'Última atividade ' + rel(new Date(ultimaAcao(p)).toISOString())));
    if (quente(p)) c.appendChild(E('span', 'os-b br', 'Quente'));
    return c;
  }
  function tabelaCom(w, L) {
    var tw = E('div', 'os-tw'), t = E('table', 'os-t'); tw.appendChild(t);
    var th = E('thead'), tr = E('tr'); ['Cliente', 'Etapa', 'Nicho', 'Valor', 'Aberturas', 'Dias na etapa', 'Última atividade'].forEach(function (h, i) { var x = E('th', null, h); x.scope = 'col'; if (i === 4 || i === 5) x.style.textAlign = 'right'; tr.appendChild(x); }); th.appendChild(tr); t.appendChild(th);
    var tb = E('tbody'); t.appendChild(tb);
    L.slice().sort(function (a, b) { return ultimaAcao(b) - ultimaAcao(a); }).forEach(function (p) {
      var e = etapa(p), r = E('tr'); r.tabIndex = 0; r.addEventListener('click', function () { abreProposta(p.id); }); r.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') abreProposta(p.id); });
      var c0 = E('td'); c0.appendChild(E('b', null, p.cliente)); r.appendChild(c0);
      var c1 = E('td'); c1.appendChild(E('span', 'os-b ' + ({fechou: 'ok', perdida: '', conversa: 'br', abriu: 'al', enviada: ''}[e]), rotStatus(p))); r.appendChild(c1);
      r.appendChild(E('td', null, NICHO[p.nicho] || 'Outro')); r.appendChild(E('td', null, valorDe(p))); r.appendChild(E('td', 'n', String(ab(p))));
      r.appendChild(E('td', 'n', e === 'fechou' || e === 'perdida' ? '—' : String(Math.floor((Date.now() - inicioEtapa(p, e)) / DIA))));
      r.appendChild(E('td', null, rel(new Date(ultimaAcao(p)).toISOString())));
      tb.appendChild(r);
    });
    w.appendChild(tw);
  }
  function abreProposta(id) {
    window.DET_ID_OS = id;
    var p = (KB.lista || []).filter(function (x) { return x.id === id; })[0];
    // garante que a proposta está na lista que o Detalhe usa
    if (p && window._lista && !_lista.some(function (x) { return x.id === id; })) _lista.push(p);
    abrirDetalhe(id, 'propostas');
    if (window.matchMedia('(min-width:1100px)').matches && KB.view !== 'lista') { document.body.classList.add('os-det-on'); $('osDrF').classList.add('on'); setTimeout(function () { var x = $('osDrX'); if (x) x.focus(); }, 50); }
    document.querySelectorAll('#osCom .os-card').forEach(function (c) { c.classList.remove('sel'); });
  }
  function fechaDrawer() { document.body.classList.remove('os-det-on'); var f = $('osDrF'); if (f) f.classList.remove('on'); }
  // barra "Em conversa" no detalhe da proposta (funil)
  window.osDetalheExtra = function (p, w) {
    if (!w || !p || p.follow === 'fechou') return;
    var on = !!KB.conversa[p.id], bar = E('div', 'os-acs'); bar.style.marginTop = '12px';
    bar.appendChild(E('span', 'os-b ' + (on ? 'br' : ''), on ? 'Em conversa desde ' + rel(KB.conversa[p.id]) : 'Funil: ' + (rotStatus(p) || '')));
    bar.appendChild(B('os-btn sm', on ? 'Tirar de "Em conversa"' : 'Marcar "Em conversa"', function () {
      adm('em_conversa', {id: p.id, on: !on}).then(function (r) {
        if (!(r && r.ok)) return msg(r && r.erro ? r.erro : 'Falta rodar o SQL do Studio OS para usar "Em conversa".', true);
        if (on) delete KB.conversa[p.id]; else KB.conversa[p.id] = new Date().toISOString();
        msg(on ? 'Saiu de "Em conversa".' : 'Marcada como "Em conversa".'); if (window.appRender) appRender(); if ($('osComCorpo')) desenhaFunil();
      });
    }));
    w.insertBefore(bar, w.children[1] || null);
  };

  // ================= Clientes =================
  var CL = {d: null, f: 'todos', q: '', ord: 'nome'};
  var STATUS = {onboarding: ['Onboarding', 'br'], ativo: ['Ativo', 'ok'], pausado: ['Pausado', 'er'], encerrado: ['Encerrado', ''], rascunho: ['Rascunho', 'al']};
  var NICHO_NOME = {arquiteto: 'Arquiteto(a)', loja: 'Loja', construtora: 'Construtora', planejados: 'Planejados', automacao: 'Automação', revestimento: 'Revestimento', materiais: 'Materiais de construção', outro: 'Outro'};
  function stCli(c) { return c.rascunho && c.status !== 'encerrado' ? 'rascunho' : c.status || 'ativo'; }
  function terminoTxt(t, dias) {
    if (!t) return '';
    var d = new Date(t + 'T12:00:00').toLocaleDateString('pt-BR');
    if (dias == null) return d;
    return d + (dias < 0 ? ' · venceu há ' + -dias + (dias === -1 ? ' dia' : ' dias') : dias <= 60 ? ' · vence em ' + dias + (dias === 1 ? ' dia' : ' dias') : '');
  }
  var FIN = {em_dia: ['Em dia', 'ok'], vence_hoje: ['Vence hoje', 'al'], atrasado: ['Atrasado', 'er'], pausado: ['Pausado', 'er'], encerrado: ['Encerrado', ''], sem_asaas: ['Sem Asaas', ''], desconhecido: ['—', '']};
  function osClientes() {
    var sc = limpa($('scrClientes'));
    cab(sc, 'Clientes', 'Cadastro, financeiro e WhatsApp', [EU() === 'isaque' ? BI('os-btn pri', 'plus', 'Novo cliente', function () { drawerCadastro({}); }) : null]);
    var bu = E('div', 'busca'); bu.appendChild(I('search', 18)); var inp = E('input', 'inp'); inp.type = 'search'; inp.placeholder = 'Buscar empresa ou contato'; inp.setAttribute('aria-label', 'Buscar cliente'); inp.value = CL.q; bu.appendChild(inp); sc.appendChild(bu);
    var ch = E('div', 'os-chips'); ch.id = 'osClCh'; sc.appendChild(ch);
    var corpo = E('div'); corpo.id = 'osClCorpo'; sc.appendChild(corpo); sk(corpo, 5);
    inp.addEventListener('input', function () { CL.q = inp.value.trim(); tabelaCl(); });
    wa('clientes_os').then(function (r) { CL.d = r; tabelaCl(); });
  }
  function tabelaCl() {
    var w = limpa($('osClCorpo')), r = CL.d; if (!w) return;
    if (!r || !r.ok || !Array.isArray(r.lista)) { erro(w, 'Não foi possível carregar os clientes: ' + ((r && r.erro) || ''), osClientes); return; }
    var stIs = function (k) { return function (c) { return stCli(c) === k; }; };
    var F = {todos: function (c) { return stCli(c) !== 'encerrado'; }, onboarding: stIs('onboarding'), ativo: stIs('ativo'), pausado: stIs('pausado'), rascunho: stIs('rascunho'), encerrado: stIs('encerrado'), atrasado: function (c) { return c.financeiro === 'atrasado'; }};
    var ch = limpa($('osClCh'));
    [['todos', 'Todos'], ['onboarding', 'Onboarding'], ['ativo', 'Ativos'], ['pausado', 'Pausados'], ['rascunho', 'Rascunho'], ['encerrado', 'Encerrados'], ['atrasado', 'Atrasados']].forEach(function (x) {
      if (['onboarding', 'rascunho'].indexOf(x[0]) > -1 && !r.lista.filter(F[x[0]]).length && CL.f !== x[0]) return;   // só aparece quando há
      var n = r.lista.filter(F[x[0]]).length, b = B('os-chip' + (CL.f === x[0] ? ' on' : ''), null, function () { CL.f = x[0]; tabelaCl(); }); b.appendChild(document.createTextNode(x[1])); b.appendChild(E('span', 'n', String(n))); b.setAttribute('aria-pressed', CL.f === x[0] ? 'true' : 'false'); ch.appendChild(b);
    });
    var ordL = E('label', 'os-ord'); ordL.appendChild(E('span', null, 'Ordenar')); var ord = E('select', 'inp'); ord.setAttribute('aria-label', 'Ordenar clientes');
    [['nome', 'Nome'], ['termino', 'Término (mais próximo)']].forEach(function (o) { var op = E('option', null, o[1]); op.value = o[0]; ord.appendChild(op); }); ord.value = CL.ord;
    ord.addEventListener('change', function () { CL.ord = ord.value; tabelaCl(); }); ordL.appendChild(ord); ch.appendChild(ordL);
    if (r.erro_asaas) erro(w, 'Situação financeira indisponível (Asaas: ' + r.erro_asaas + ').');
    var nq = norm(CL.q), L = r.lista.filter(F[CL.f]).filter(function (c) { return !nq || norm(c.nome + ' ' + c.contato).indexOf(nq) > -1; });
    L.sort(CL.ord === 'termino' ? function (a, b) { return (a.termino ? 0 : 1) - (b.termino ? 0 : 1) || String(a.termino || '').localeCompare(String(b.termino || '')) || a.nome.localeCompare(b.nome); } : function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    if (!r.lista.length) { vazio(w, 'Nenhum cliente cadastrado ainda.', EU() === 'isaque' ? 'Use "Novo cliente" para cadastrar CPF ou CNPJ, e-mail do responsável e o ID do Asaas.' : 'O Isaque cadastra os clientes.'); return; }
    if (!L.length) { vazio(w, 'Nenhum cliente neste filtro.'); return; }
    var tw = E('div', 'os-tw'), t = E('table', 'os-t'); tw.appendChild(t);
    var COLS = ['Nome', 'Plano'].concat(EU() === 'isaque' ? ['Valor'] : []).concat(['Vencimento', 'Término', 'Status']);
    var th = E('thead'), tr = E('tr'); COLS.forEach(function (h) { var x = E('th', null, h); x.scope = 'col'; tr.appendChild(x); }); th.appendChild(tr); t.appendChild(th);
    var tb = E('tbody'); t.appendChild(tb);
    L.forEach(function (c) {
      var r2 = E('tr'); r2.tabIndex = 0; r2.addEventListener('click', function () { osFicha(c.id); }); r2.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') osFicha(c.id); });
      var c0 = E('td'); c0.appendChild(E('b', null, c.nome)); if (c.contato) c0.appendChild(E('span', 'sub', c.contato)); if (c.nicho) c0.appendChild(E('span', 'sub', NICHO_NOME[c.nicho] || c.nicho)); r2.appendChild(c0);
      var cP = E('td', null, c.plano || '—'); if (c.plano_a_confirmar || (!c.plano && c.status !== 'encerrado')) { cP.appendChild(document.createElement('br')); cP.appendChild(E('span', 'os-b al', 'Plano a confirmar')); } r2.appendChild(cP);
      if (EU() === 'isaque') r2.appendChild(E('td', null, c.valor || '—'));
      r2.appendChild(E('td', null, c.vencimento_dia ? 'dia ' + c.vencimento_dia : '—'));
      var cT = E('td'); if (c.termino) { cT.appendChild(document.createTextNode(new Date(c.termino + 'T12:00:00').toLocaleDateString('pt-BR'))); if (c.dias_termino != null && c.dias_termino <= 60) cT.appendChild(E('span', 'os-b ' + (c.dias_termino < 0 ? 'er' : 'al'), c.dias_termino < 0 ? 'Venceu' : 'Vence em ' + c.dias_termino + 'd')); } else cT.textContent = '—'; r2.appendChild(cT);
      var sk2 = STATUS[stCli(c)] || STATUS.ativo, f = FIN[c.financeiro] || FIN.desconhecido, c3 = E('td'); c3.appendChild(E('span', 'os-b ' + sk2[1], sk2[0]));
      if (stCli(c) !== 'encerrado' && ['atrasado', 'em_dia', 'vence_hoje'].indexOf(c.financeiro) > -1) c3.appendChild(E('span', 'sub', c.financeiro === 'atrasado' ? 'Atrasado ' + c.dias_atraso + 'd' : f[0]));
      if (!c.responsavel_ok && stCli(c) !== 'encerrado') c3.appendChild(E('span', 'sub', 'sem responsável verificado'));
      r2.appendChild(c3);
      tb.appendChild(r2);
    });
    w.appendChild(tw);
  }
  // ---- ficha (estilo Attio): cabeçalho, ações rápidas, abas, linha do tempo unificada, anotações
  var FC = {id: null, d: null, aba: 'geral'};
  window.osFicha = function (id) {
    if (!id) return;
    FC.id = id; FC.aba = FC.id === id ? FC.aba : 'geral';
    irPara('ficha');
    var sc = limpa($('scrFicha'));
    sc.appendChild(BI('os-btn sm', 'left', 'Clientes', function () { irPara('clientes'); }, 'Voltar para Clientes'));
    var corpo = E('div'); corpo.id = 'osFcCorpo'; corpo.style.marginTop = '12px'; sc.appendChild(corpo); sk(corpo, 6);
    try { history.replaceState(null, '', location.pathname + '#ficha=' + id); } catch (e) {}
    wa('ficha', {id: id}).then(function (r) { if (FC.id !== id) return; FC.d = r; ficha(); });
  };
  function ficha() {
    var w = limpa($('osFcCorpo')), r = FC.d; if (!w) return;
    if (!r || !r.ok || !r.cliente) { erro(w, 'Não foi possível abrir a ficha: ' + ((r && r.erro) || ''), function () { osFicha(FC.id); }); return; }
    ['contatos', 'conversas', 'notas', 'linha'].forEach(function (k) { if (!Array.isArray(r[k])) r[k] = []; });
    var c = r.cliente, hd = E('div', 'os-fc-hd');
    hd.appendChild(E('div', 'os-fc-av', String(c.nome || '?').trim().split(/\s+/).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase()));
    var tx = E('div'); tx.style.flex = '1'; tx.style.minWidth = '0'; tx.appendChild(E('h1', null, c.nome));
    var m = E('div', 'm');
    var stc = STATUS[stCli(c)] || STATUS.ativo; m.appendChild(E('span', 'os-b ' + stc[1], stc[0]));
    if (c.plano) m.appendChild(E('span', null, c.plano));
    if (!c.plano || c.plano_status === 'a_confirmar') m.appendChild(E('span', 'os-b al', 'Plano a confirmar'));
    if (c.vencimento_dia) m.appendChild(E('span', null, '· vence dia ' + c.vencimento_dia));
    if (r.situacao) { var f = FIN[r.situacao] || FIN.desconhecido; m.appendChild(E('span', 'os-b ' + f[1], f[0])); }
    if (r.financeiro && r.financeiro.abertos) { var at = r.financeiro.abertos.filter(function (p) { return p.dias > 0; }); m.appendChild(E('span', 'os-b ' + (at.length ? 'er' : 'ok'), at.length ? 'Atrasado ' + Math.max.apply(null, at.map(function (p) { return p.dias; })) + ' dias' : 'Em dia')); }
    tx.appendChild(m); hd.appendChild(tx); w.appendChild(hd);
    if (c.rascunho) {   // criado pelo contrato da Clicksign: o bot só atende depois de confirmado
      var rc = E('div', 'os-rasc'); rc.setAttribute('role', 'status');
      rc.appendChild(E('p', null, EU() === 'isaque' ? 'Cadastro em rascunho: criado pelo contrato assinado na Clicksign. Confira o e-mail do responsável, o Asaas e os números em "Editar cadastro" e depois confirme. Enquanto isso, o bot não atende este CNPJ.' : 'Cadastro em rascunho (criado pelo contrato da Clicksign). O Isaque precisa conferir e confirmar.'));
      if (EU() === 'isaque') {
        var bc = B('os-btn pri sm', 'Confirmar cadastro', function () {
          bc.disabled = true;
          wa('cliente_confirmar', {cliente_id: c.id}).then(function (x) { bc.disabled = false; if (!x.ok) return msg(x.erro || 'Não foi possível confirmar.', true); msg('Cadastro confirmado.'); CL.d = null; osFicha(c.id); });
        });
        rc.appendChild(bc);
      }
      w.appendChild(rc);
    }
    // ações rápidas
    var ac = E('div', 'os-acs'); w.appendChild(ac);
    var conv = (r.conversas || [])[0];
    ac.appendChild(BI('os-btn' + (conv ? ' pri' : ''), 'chat', 'WhatsApp', function () {
      if (conv) { irPara('atend'); setTimeout(function () { atApp.abrir(conv.id); }, 60); return; }
      var tel = (r.contatos.filter(function (x) { return x.perfil === 'responsavel'; })[0] || r.contatos[0] || {}).telefone;
      if (tel) window.open('https://wa.me/' + tel, '_blank', 'noopener'); else msg('Nenhum número cadastrado para este cliente.', true);
    }));
    if (c.email_responsavel) { var em = E('a', 'os-btn'); em.href = 'mailto:' + c.email_responsavel; em.appendChild(I('mail')); em.appendChild(E('span', null, 'E-mail')); ac.appendChild(em); }
    if (c.tem_senha) ac.appendChild(BI('os-btn', 'key', 'Copiar senha do onboarding', function () {
      wa('senha_cliente', {id: c.id}).then(function (x) {
        if (!x.ok) return msg(x.erro || 'erro', true);
        var t = (x.url ? 'Formulário: ' + x.url + '\n' : '') + 'Senha: ' + x.senha;
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { msg('Senha copiada (' + x.nicho + ').'); }, function () { prompt('Copie:', t); });
      });
    }));
    var link = function (u, ico, t) { if (!u) return; var a = E('a', 'os-btn'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.appendChild(I(ico)); a.appendChild(E('span', null, t)); ac.appendChild(a); };
    link(c.drive_url, 'folder', 'Drive'); link(c.manual_gravacao_url, 'link', 'Manual');
    if (window.atApp && window.atApp.sugerir) ac.appendChild(BI('os-btn', 'chat', 'Sugerir resposta', function () { window.atApp.sugerir(c.id); }));
    if (EU() === 'isaque') ac.appendChild(BI('os-btn', 'edit', 'Editar cadastro', function () { drawerCadastro(Object.assign({}, c, {id: c.id})); }));
    // abas
    var tabs = E('div', 'os-tabs'); tabs.setAttribute('role', 'tablist'); w.appendChild(tabs);
    var corpo = E('div'); corpo.setAttribute('role', 'tabpanel'); w.appendChild(corpo);
    [['geral', 'Visão geral'], ['equipe', 'Equipe do cliente'], ['conversas', 'Conversas'], ['fin', 'Financeiro'], ['proposta', 'Proposta/Contrato'], ['onb', 'Onboarding'], ['arq', 'Arquivos'], ['notas', 'Anotações' + (r.notas.length ? ' (' + r.notas.length + ')' : '')]].forEach(function (x) {
      var b = B(FC.aba === x[0] ? 'on' : '', x[1], function () { FC.aba = x[0]; ficha(); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', FC.aba === x[0] ? 'true' : 'false'); tabs.appendChild(b);
    });
    ({geral: abaGeral, equipe: abaEquipe, conversas: abaConversas, fin: abaFin, proposta: abaProposta, onb: abaOnb, arq: abaArq, notas: abaNotas})[FC.aba](corpo, r);
  }
  function dl(box, pares) { var d = E('dl', 'os-dl'); pares.forEach(function (p) { if (p[1] == null || p[1] === '') return; d.appendChild(E('dt', null, p[0])); d.appendChild(E('dd', null, p[1])); }); box.appendChild(d); }
  var TL = {msg_in: ['', 'Mensagem do cliente'], msg_out: ['br', 'Mensagem enviada'], comentario: ['al', 'Comentário interno'], nota: ['al', 'Anotação'], pagamento: ['ok', 'Pagamento'], regua: ['', 'Cobrança'], alerta: ['er', 'Alerta'], proposta: ['br', 'Proposta']};
  function linhaTempo(box, L, n) {
    if (!L.length) { vazio(box, 'Nada registrado ainda.'); return; }
    var tl = E('div', 'os-tl'); box.appendChild(tl);
    L.slice(0, n || 30).forEach(function (x) {
      var k = TL[x.tipo] || ['', x.tipo], i = E('div', 'os-tl-i ' + k[0]);
      i.appendChild(E('b', null, k[1] + (x.autor ? ' · ' + (NOMES[x.autor] || x.autor) : x.origem && x.tipo === 'msg_out' ? ' · ' + ({ia: 'IA', menu: 'menu', regua: 'régua', sistema: 'sistema', equipe_admin: 'equipe'}[x.origem] || x.origem) : '')));
      i.appendChild(E('span', null, rel(x.em)));
      if (x.texto) i.appendChild(E('p', null, String(x.texto).slice(0, 400)));
      tl.appendChild(i);
    });
  }
  function propostasDoCliente(c) {
    var toks = norm(c.nome).split(/[^a-z0-9]+/).filter(function (t) { return t.length >= 4 && ['studio', 'arquitetura', 'interiores', 'design', 'construtora', 'ltda', 'eireli'].indexOf(t) < 0; });
    if (!toks.length) return [];
    return (KB.lista || window._lista || []).filter(function (p) { var n = norm(p.cliente); return toks.some(function (t) { return n.indexOf(t) > -1; }); });
  }
  // ---- cartão único: contrato, situação, dados cadastrais e pendências (Parte 3)
  function cartaoCliente(w, r) {
    var c = r.cliente, card = E('div', 'os-cc'); w.appendChild(card);
    var top = E('div', 'os-cc-g'); card.appendChild(top);
    var item = function (rot, val, extra) { var d = E('div', 'os-cc-i'); d.appendChild(E('span', 'k', rot)); var v = E('b', null, val || '—'); d.appendChild(v); if (extra) d.appendChild(extra); top.appendChild(d); };
    var st = STATUS[stCli(c)] || STATUS.ativo;
    item('Plano', c.plano || (c.plano_codigo ? PLN[c.plano_codigo] : 'A confirmar'));
    if (EU() === 'isaque') item('Valor mensal', c.valor_mensal || '');
    item('Vencimento', c.vencimento_dia ? 'dia ' + c.vencimento_dia : '');
    item('Início', c.inicio_contrato ? new Date(c.inicio_contrato + 'T12:00:00').toLocaleDateString('pt-BR') : '');
    var av = null; if (c.termino && c.dias_termino != null && c.dias_termino <= 60) av = E('span', 'os-b ' + (c.dias_termino < 0 ? 'er' : 'al'), c.dias_termino < 0 ? 'Contrato vencido' : 'Vence em ' + c.dias_termino + (c.dias_termino === 1 ? ' dia' : ' dias'));
    item('Término', c.termino ? new Date(c.termino + 'T12:00:00').toLocaleDateString('pt-BR') : '', av);
    item('Status', st[0]);
    item('Nicho', NICHO_NOME[c.nicho] || '');
    var sit = r.situacao ? (FIN[r.situacao] || FIN.desconhecido)[0] : r.financeiro && r.financeiro.abertos ? (r.financeiro.abertos.some(function (p) { return p.dias > 0; }) ? 'Atrasado' : 'Em dia') : (c.asaas_customer_id ? '—' : 'Sem Asaas');
    item('Situação no Asaas', sit);
    var cad = E('div', 'os-cc-cad'); card.appendChild(cad);
    cad.appendChild(E('h3', null, 'Dados cadastrais'));
    var resp = [c.nome_responsavel, c.email_responsavel, c.telefone_responsavel ? fmtTel(c.telefone_responsavel) : ''].filter(Boolean).join(' · ');
    dl(cad, [['Razão social', c.razao_social], ['Nome fantasia', c.nome_fantasia], [spDoc.tipo(c.cnpj), c.cnpj ? spDoc.fmt(c.cnpj) : ''], ['Endereço', c.endereco], ['Instagram', c.instagram],
      ['Responsável', resp], ['E-mail financeiro', c.email_financeiro], ['Contato', c.contato], ['Asaas', c.asaas_customer_id], ['Cliente desde', c.criado_em ? new Date(c.criado_em).toLocaleDateString('pt-BR') : ''], ['Observações', c.observacoes]]);
    if (c.clicksign_url) { var a = E('a', 'os-btn sm'); a.href = c.clicksign_url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.appendChild(I('link')); a.appendChild(E('span', null, 'Contrato na Clicksign')); cad.appendChild(a); }
    if (EU() === 'isaque' && r.ficha_sql === false) cad.appendChild(E('p', 'os-plano-tr', 'Para guardar nicho, início/término e os dados cadastrais, rode o SQL db/2026-12-11_ficha_cliente.sql.'));
    var pend = E('div', 'os-cc-pend'); pend.id = 'osPendCli'; card.appendChild(pend);
    if (window.osDesenhaPendCli) window.osDesenhaPendCli(pend, r);
  }
  function abaGeral(w, r) {
    var c = r.cliente;
    cartaoCliente(w, r);
    blocoPlano(w, c);
    blocoExcecoes(w, c);
    blocoDrive(w, c, r.drive);
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Números no WhatsApp')); hd.appendChild(E('span', null, String(r.contatos.length))); w.appendChild(hd);
    var L = E('div', 'os-list'); w.appendChild(L);
    if (!r.contatos.length) vazio(L, 'Nenhum número cadastrado.');
    r.contatos.forEach(function (x) { L.appendChild(li((x.nome || 'Sem nome') + ' · ' + fmtTel(x.telefone), x.perfil === 'responsavel' ? 'Responsável' : 'Equipe', null, E('span', 'os-b ' + (x.verificado ? 'ok' : 'al'), x.verificado ? 'Verificado' : 'Não verificado'))); });
    var hd2 = E('div', 'os-blk-hd'); hd2.appendChild(E('h2', null, 'Linha do tempo')); w.appendChild(hd2);
    var L2 = r.linha.slice(); propostasDoCliente(c).forEach(function (p) { L2.push({tipo: 'proposta', em: p.criado_em, texto: p.cliente + ' · ' + rotStatus(p)}); });
    L2.sort(function (a, b) { return String(b.em).localeCompare(String(a.em)); });
    var b = E('div', 'os-list'); b.style.padding = '10px 14px'; w.appendChild(b); linhaTempo(b, L2, 25);
  }
  var PLN = {v1: 'Plano V1 (de entrada)', p1: 'Plano 01', p2: 'Plano 02', p3: 'Plano 03 (Completo)'};
  var POR = {isaque: 'Isaque', ju: 'Ju', contrato: 'contrato da Clicksign'};
  function dataBR(v) { if (!v) return ''; var d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T12:00:00' : v); return isNaN(d) ? '' : d.toLocaleDateString('pt-BR'); }
  function blocoPlano(w, c) {
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Plano e contrato')); w.appendChild(hd);
    var cx = E('div', 'os-plano'); w.appendChild(cx);
    var conf = c.plano_codigo && c.plano_status !== 'a_confirmar';
    dl(cx, [
      ['Plano', c.plano_codigo ? PLN[c.plano_codigo] || c.plano : 'A confirmar'],
      ['Situação', conf ? 'Confirmado' : 'A confirmar (o bot só responde as regras comuns)'],
      ['Alterado por', c.plano_alterado_por ? (POR[c.plano_alterado_por] || c.plano_alterado_por) + (c.plano_alterado_em ? ' em ' + dataBR(c.plano_alterado_em) : '') : ''],
      ['Contrato assinado em', dataBR(c.contrato_assinado_em)],
      ['Vigência até', dataBR(c.vigencia_ate)],
      ['Valor mensal (contrato)', c.valor_mensal || ''],
    ]);
    if (c.contrato_info && c.contrato_info.trecho_plano) { var tr = E('p', 'os-plano-tr', 'Trecho lido do contrato: "' + String(c.contrato_info.trecho_plano).slice(0, 200) + '"'); cx.appendChild(tr); }
    if (EU() !== 'isaque') { cx.appendChild(E('p', 'os-plano-tr', 'Só o Isaque altera o plano.')); return; }
    var lin = E('div', 'os-plano-ac'); cx.appendChild(lin);
    var lb = E('label', 'label', 'Plano (escolha manual)'); lb.htmlFor = 'osPlanoSel'; lin.appendChild(lb);
    var sel = E('select', 'inp'); sel.id = 'osPlanoSel';
    [['', 'A confirmar']].concat(Object.keys(PLN).map(function (k) { return [k, PLN[k]]; })).forEach(function (o) { var op = E('option', null, o[1]); op.value = o[0]; sel.appendChild(op); });
    sel.value = conf ? c.plano_codigo : ''; lin.appendChild(sel);
    var bs = B('os-btn pri', 'Salvar plano', function () {
      bs.disabled = true;
      wa('plano_definir', {cliente_id: c.id, plano: sel.value || null}).then(function (x) { bs.disabled = false; if (!x.ok) return msg(x.erro || 'Não foi possível salvar o plano.', true); msg(sel.value ? 'Plano salvo: ' + PLN[sel.value] + '.' : 'Plano marcado como "a confirmar".'); CL.d = null; osFicha(c.id); });
    });
    var bb = BI('os-btn', 'search', 'Buscar contrato na Clicksign', function () {
      if (!c.cnpj) return msg('Cadastre o CPF ou CNPJ do cliente para buscar o contrato.', true);
      bb.disabled = true; st.textContent = 'Buscando nos contratos assinados da Clicksign… pode levar até 1 minuto.';
      wa('clicksign_buscar', {cliente_id: c.id}).then(function (x) {
        bb.disabled = false;
        if (!x.ok) { st.textContent = ''; return msg(x.erro || 'Não foi possível buscar na Clicksign.', true); }
        if (x.encontrado) { st.textContent = ''; msg('Contrato encontrado' + (x.envelope ? ' (' + x.envelope + ')' : '') + '. Plano: ' + (x.plano_nome || 'não identificado — confirme à mão') + '.'); CL.d = null; osFicha(c.id); return; }
        st.textContent = 'Nenhum contrato assinado com o ' + spDoc.tipo(c.cnpj) + ' deste cliente' + (typeof x.envelopes === 'number' ? ' (' + x.envelopes + ' contratos vistos, ' + (x.lidos || 0) + ' lidos)' : '') + '.' + (x.tempo_esgotado ? ' O tempo acabou antes de olhar todos: tente de novo.' : '');
      });
    });
    var bt = E('div', 'os-acs'); bt.style.margin = '10px 0 0'; bt.appendChild(bs); bt.appendChild(bb); lin.appendChild(bt);
    var st = E('p', 'os-plano-tr'); st.setAttribute('aria-live', 'polite'); lin.appendChild(st);
  }
  var MARC = {stories_sem_aprovacao: 'Stories sem aprovação', sem_marcar_arquitetos: 'Não marcar @ de arquitetos (só menção oculta)'};
  // material enviado ao suporte → <pasta do cliente>/Stories/AAAA-MM-DD (conta de serviço do Google)
  function blocoDrive(w, c, d) {
    d = d || {};
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Material do suporte (Drive)')); w.appendChild(hd);
    var cx = E('div', 'os-plano'); w.appendChild(cx);
    var f = d.fila || {};
    dl(cx, [
      ['Pasta do Drive', d.pasta_id ? 'cadastrada (ID ' + d.pasta_id + ')' : c.drive_url ? 'o link cadastrado não é de uma pasta' : 'não cadastrada'],
      ['Onde o material cai', d.pasta_id ? 'Stories › AAAA-MM-DD, com CONTEXTO.txt' : ''],
      ['Esperando a pasta', f.sem_pasta ? f.sem_pasta + (f.sem_pasta === 1 ? ' arquivo' : ' arquivos') : ''],
      ['Na fila para o Drive', f.fila ? f.fila + (f.fila === 1 ? ' arquivo' : ' arquivos') : ''],
    ]);
    if (!d.pasta_id) cx.appendChild(E('p', 'os-plano-tr', EU() === 'isaque' ? 'Cole o link da pasta do cliente em "Editar cadastro" › Pasta do Drive (link). Fotos, vídeos e documentos que o cliente mandar ao suporte vão para lá.' : 'Peça ao Isaque para cadastrar a pasta do Drive deste cliente.'));
    if (EU() !== 'isaque') return;
    if (!d.configurado) { cx.appendChild(E('p', 'os-plano-tr', 'A conta de serviço do Google ainda não está ligada (variável GOOGLE_SERVICE_ACCOUNT_JSON no Vercel).')); return; }
    var lin = E('div', 'os-plano-ac'); cx.appendChild(lin);
    lin.appendChild(E('p', 'os-plano-tr', 'Compartilhe a pasta do cliente como Editor com a conta de serviço:'));
    var em = E('p', 'os-drive-em', d.conta || ''); lin.appendChild(em);
    var bc = B('os-btn sm', 'Copiar e-mail da conta', function () { (navigator.clipboard ? navigator.clipboard.writeText(d.conta) : Promise.reject()).then(function () { msg('E-mail da conta de serviço copiado.'); }, function () { prompt('Copie:', d.conta); }); });
    lin.appendChild(bc);
  }
  function blocoExcecoes(w, c) {
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Exceções combinadas')); w.appendChild(hd);
    var cx = E('div', 'os-plano-ac os-exc'); w.appendChild(cx);
    var M = Array.isArray(c.excecoes_marcadores) ? c.excecoes_marcadores.filter(function (m) { return MARC[m]; }) : [];
    cx.appendChild(E('p', 'os-plano-tr', 'O bot do WhatsApp considera estas combinações antes da regra geral.'));
    if (EU() !== 'isaque') {
      if (!M.length && !c.excecoes) { cx.appendChild(E('p', null, 'Nenhuma exceção: vale a regra geral.')); return; }
      var bx = E('div', 'os-acs'); M.forEach(function (m) { bx.appendChild(E('span', 'os-b br', MARC[m])); }); cx.appendChild(bx);
      if (c.excecoes) cx.appendChild(E('p', null, c.excecoes));
      return;
    }
    var cks = {};
    Object.keys(MARC).forEach(function (m) { var lb = E('label', 'ck-l'); var ck = E('input'); ck.type = 'checkbox'; ck.checked = M.indexOf(m) > -1; lb.appendChild(ck); lb.appendChild(E('span', null, MARC[m])); cx.appendChild(lb); cks[m] = ck; });
    var f = E('div', 'field'); f.style.marginTop = '8px'; var l = E('label', 'label', 'Outras combinações (texto)'); l.htmlFor = 'osExcTxt'; f.appendChild(l);
    var ta = E('textarea', 'inp'); ta.id = 'osExcTxt'; ta.rows = 3; ta.maxLength = 1000; ta.value = c.excecoes || ''; ta.placeholder = 'ex.: aprovação do feed pode ser pelo WhatsApp'; f.appendChild(ta); cx.appendChild(f);
    var bs = B('os-btn pri', 'Salvar exceções', function () {
      var mk = Object.keys(cks).filter(function (m) { return cks[m].checked; });
      bs.disabled = true;
      wa('excecoes_salvar', {cliente_id: c.id, marcadores: mk, texto: ta.value}).then(function (x) { bs.disabled = false; if (!x.ok) return msg(x.erro || 'Não foi possível salvar.', true); c.excecoes = x.excecoes; c.excecoes_marcadores = x.excecoes_marcadores; msg('Exceções salvas.'); });
    });
    cx.appendChild(bs);
  }
  function fmtTel(t) { var d = String(t || '').replace(/^55/, ''); return d.length >= 10 ? '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4) : t; }
  function abaConversas(w, r) {
    if (!r.conversas.length) { vazio(w, 'Nenhuma conversa com este cliente.', 'Quando um número dele mandar mensagem, aparece aqui.'); return; }
    var L = E('div', 'os-list'); w.appendChild(L);
    r.conversas.forEach(function (v) { L.appendChild(li(fmtTel(v.telefone), v.modo === 'humano' ? 'com a equipe' : 'com a IA', rel(v.ultima), v.nao_lidas ? E('span', 'os-b er', v.nao_lidas + ' não lida(s)') : null, function () { irPara('atend'); setTimeout(function () { atApp.abrir(v.id); }, 60); })); });
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Mensagens recentes')); w.appendChild(hd);
    var b = E('div', 'os-list'); b.style.padding = '10px 14px'; w.appendChild(b);
    linhaTempo(b, r.linha.filter(function (x) { return /^msg_|comentario/.test(x.tipo); }), 40);
  }
  function abaFin(w, r) {
    if (EU() !== 'isaque') { dl(w, [['Situação', (FIN[r.situacao] || FIN.desconhecido)[0]]]); w.appendChild(E('p', 'card-sub', 'Valores e cobranças ficam só com o Isaque.')); return; }
    var F = r.financeiro;
    if (!F) { vazio(w, 'Cliente sem vínculo com o Asaas.', 'Edite o cadastro e preencha o ID do Asaas (cus_...).'); return; }
    if (F.erro) erro(w, 'Asaas: ' + F.erro);
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Em aberto')); w.appendChild(hd);
    var L = E('div', 'os-list'); w.appendChild(L);
    if (!F.abertos.length) vazio(L, 'Nada em aberto.');
    F.abertos.forEach(function (p) { var x = li(p.valor, 'vence ' + p.vencimento + (p.descricao ? ' · ' + p.descricao : ''), null, E('span', 'os-b ' + (p.dias > 0 ? 'er' : p.dias === 0 ? 'al' : 'ok'), p.dias > 0 ? 'atrasada ' + p.dias + 'd' : p.dias === 0 ? 'vence hoje' : 'a vencer')); var st = selTipo({id: p.id, cliente: r.cliente.nome, cliente_id: r.cliente.id, valor: p.valor, tipo: p.tipo, tipo_marcado: p.tipo_marcado, descricao: p.descricao}, function () { osFicha(r.cliente.id); }); st.className = 'os-ft'; x.classList.add('os-li-w'); x.appendChild(st); if (p.link) { var a = E('a', 'os-btn sm', 'Abrir'); a.href = p.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; x.appendChild(a); } L.appendChild(x); });
    var bsr = B('os-btn sm', 'Simular régua deste cliente', function () {
      bsr.disabled = true;
      wa('regua_simular_cliente', {id: r.cliente.id}).then(function (y) {
        bsr.disabled = false; if (!y.ok) return msg(y.erro || 'erro', true);
        var cx = E('div', 'os-sim');
        cx.appendChild(E('p', 'card-sub', y.destinatario ? 'Recebe a cobrança: ' + y.destinatario.nome + ' (final ' + y.destinatario.final + ')' + (y.destinatario.marcado ? '' : ', 1º responsável (padrão)') : 'Nenhum responsável verificado: a régua não manda WhatsApp (só o e-mail do Asaas).'));
        if (!y.cobrancas.length) cx.appendChild(E('p', 'card-sub', 'Nada em aberto no Asaas agora.'));
        y.cobrancas.forEach(function (cb) {
          cx.appendChild(E('h3', null, cb.valor + ' · vence ' + cb.vencimento + ' · ' + (cb.tipo === 'projeto' ? 'Projeto (site)' : 'Mensalidade') + ' (' + cb.tipo_origem + ')'));
          var novo = function (li2, n) {
            if (!n) return;
            var d = E('div', 'os-sim-v2'); d.appendChild(E('b', null, 'Texto novo (' + n.modelo + ', quando a Meta aprovar):'));
            d.appendChild(E('pre', 'os-sim-pre', n.texto + (n.botoes && n.botoes.length ? '\n[botões: ' + n.botoes.join(' · ') + ']' : '')));
            (n.pagamento || []).forEach(function (m) { d.appendChild(E('pre', 'os-sim-pre', m)); });
            li2.appendChild(d);
          };
          var ul = E('ul', 'os-sim-l'); cb.etapas.forEach(function (et) { var li2 = E('li'); li2.appendChild(E('b', null, et.etapa + ': ')); li2.appendChild(document.createTextNode(et.texto)); novo(li2, et.novo); ul.appendChild(li2); });
          var lp = E('li'); lp.appendChild(E('b', null, 'pago: ')); lp.appendChild(document.createTextNode(cb.pago + ' (só se já houve cobrança de atraso)')); novo(lp, cb.pago_novo); ul.appendChild(lp);
          cx.appendChild(ul);
        });
        hModal('Simulação da régua · ' + y.cliente, 'Nada é enviado. Textos que sairiam em cada etapa:', function (corpo) { corpo.appendChild(cx); }, [{t: 'Fechar', f: hFechar}]);
      });
    });
    hd.appendChild(bsr);
    var hd2 = E('div', 'os-blk-hd'); hd2.appendChild(E('h2', null, 'Últimos pagamentos')); w.appendChild(hd2);
    var L2 = E('div', 'os-list'); w.appendChild(L2); if (!F.pagos.length) vazio(L2, 'Nenhum pagamento encontrado.');
    F.pagos.forEach(function (p) { L2.appendChild(li(p.valor, 'vencimento ' + p.vencimento + (p.pago_em ? ' · pago em ' + p.pago_em.split('-').reverse().join('/') : ''), null, E('span', 'os-b ok', 'Pago'))); });
    var hd3 = E('div', 'os-blk-hd'); hd3.appendChild(E('h2', null, 'Régua de cobrança (WhatsApp)')); w.appendChild(hd3);
    var L3 = E('div', 'os-list'); w.appendChild(L3); if (!(F.regua || []).length) vazio(L3, 'Nenhum aviso enviado.');
    (F.regua || []).forEach(function (e) { L3.appendChild(li(e.etapa, rel(e.em), null, e.simulado ? E('span', 'os-b', 'Simulação') : E('span', 'os-b ok', 'Enviado'))); });
  }
  function abaProposta(w, r) {
    var P = propostasDoCliente(r.cliente);
    w.appendChild(E('p', 'card-sub', 'Propostas com o nome parecido com o desta empresa.'));
    if (!P.length) { vazio(w, 'Nenhuma proposta encontrada.', 'A ligação é feita pelo nome da empresa.'); return; }
    var L = E('div', 'os-list'); w.appendChild(L);
    P.forEach(function (p) { L.appendChild(li(p.cliente, valorDe(p) + ' · ' + new Date(p.criado_em).toLocaleDateString('pt-BR'), null, E('span', 'os-b ' + (etapa(p) === 'fechou' ? 'ok' : ''), rotStatus(p)), function () { irPara('propostas'); abreProposta(p.id); })); });
  }
  function abaOnb(w, r) {
    var c = r.cliente;
    dl(w, [['Formulário', c.onboarding_url || '—'], ['Senha', c.tem_senha ? 'cadastrada (use "Copiar senha")' : 'sem senha vinculada']]);
    if (c.onboarding_url) { var a = E('a', 'os-btn'); a.style.marginTop = '12px'; a.href = c.onboarding_url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.appendChild(I('link')); a.appendChild(E('span', null, 'Abrir formulário')); w.appendChild(a); }
  }
  function abaArq(w, r) {
    var c = r.cliente; if (!c.drive_url && !c.manual_gravacao_url) { vazio(w, 'Nenhum link de arquivos.', EU() === 'isaque' ? 'Edite o cadastro para incluir o Drive e o manual de gravação.' : ''); return; }
    var L = E('div', 'os-list'); w.appendChild(L);
    [[c.drive_url, 'Pasta no Drive'], [c.manual_gravacao_url, 'Manual de gravação']].forEach(function (x) { if (!x[0]) return; var a = E('a', 'os-li'); a.href = x[0]; a.target = '_blank'; a.rel = 'noopener noreferrer'; var g = E('div', 'g'); g.appendChild(E('b', null, x[1])); g.appendChild(E('span', null, x[0])); a.appendChild(g); L.appendChild(a); });
  }
  // equipe do cliente: responsável(is) + colaboradores que falam com o suporte pelo WhatsApp
  function abaEquipe(w, r) {
    var c = r.cliente, ju = EU() === 'ju', COB = null;
    var f = E('div', 'card os-eq-f'); f.appendChild(E('b', null, 'Adicionar pessoa da equipe do cliente'));
    f.appendChild(E('p', 'os-eq-p', 'Entra já verificada como equipe: fala de gravação, material, stories, prazos e plano. Financeiro, contrato e cancelamento ficam só com o responsável.'));
    var cpo = function (rot, ph, max, tipo) { var l = E('label', 'os-eq-l'); l.appendChild(E('span', null, rot)); var i = E('input', 'inp'); i.type = tipo || 'text'; i.placeholder = ph; i.maxLength = max; l.appendChild(i); f.appendChild(l); return i; };
    var iN = cpo('Nome', 'Ex.: Bia', 80), iC = cpo('Cargo', 'Ex.: social media', 80), iT = cpo('WhatsApp', 'DDD + número', 20, 'tel');
    var bt = BI('os-btn pri', 'plus', 'Adicionar à equipe', function () {
      if (!iN.value.trim()) return iN.focus(); if (iT.value.replace(/\D/g, '').length < 10) { msg('WhatsApp inválido (DDD + número).', true); return iT.focus(); }
      bt.disabled = true;
      wa('equipe_salvar', {cliente_id: c.id, nome: iN.value.trim(), cargo: iC.value.trim(), telefone: iT.value}).then(function (x) { bt.disabled = false; if (!x.ok) return msg(x.erro || 'erro', true); msg('Pessoa adicionada à equipe.'); osFicha(c.id); });
    }); f.appendChild(bt); w.appendChild(f);
    var grupo = function (titulo, L, resp) {
      var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, titulo)); hd.appendChild(E('span', null, String(L.length))); w.appendChild(hd);
      var box = E('div', 'os-list'); w.appendChild(box);
      if (!L.length) { vazio(box, resp ? 'Nenhum responsável cadastrado.' : 'Ninguém da equipe do cliente ainda.'); return; }
      L.forEach(function (x) {
        var row = li((x.nome || 'Sem nome') + (x.cargo ? ' · ' + x.cargo : ''), fmtTel(x.telefone) + (x.sql_email ? ' · ' + (x.email || 'sem e-mail') : ''), null, E('span', 'os-b ' + (x.ativo === false ? '' : x.verificado ? 'ok' : 'al'), x.ativo === false ? 'Desativado' : x.verificado ? 'Verificado' : 'Não verificado'));
        var ac = E('div', 'os-eq-ac');
        var faz = function (acao, ok) { return function () { wa(acao, {id: x.id}).then(function (y) { if (!y.ok) return msg(y.erro || 'erro', true); msg(ok); osFicha(c.id); }); }; };
        if (!resp && !ju && x.ativo !== false) ac.appendChild(B('os-btn sm', 'Tornar responsável', faz('contato_promover', 'Agora é responsável.')));
        if (!resp || !ju) ac.appendChild(x.ativo === false ? B('os-btn sm', 'Reativar', faz('contato_reativar', 'Reativado.')) : B('os-btn sm', 'Desativar', faz('contato_desativar', 'Desativado: não fala mais com o suporte.')));
        if (resp && x.sql_cobranca && COB && COB.id === x.id) row.appendChild(E('span', 'os-b al', x.recebe_cobranca ? 'Recebe a cobrança' : 'Recebe a cobrança (padrão)'));
        if (resp && !ju && x.sql_cobranca && x.ativo !== false && x.verificado && !(COB && COB.id === x.id)) ac.appendChild(B('os-btn sm', 'Receber cobrança', faz('contato_cobranca', 'Agora só este responsável recebe a régua de cobrança.')));
        var fe = null;
        if (x.sql_email && (!resp || !ju)) ac.appendChild(B('os-btn sm', 'Editar e-mail', function () {
          if (fe) { fe.remove(); fe = null; return; }
          fe = E('div', 'os-eq-em'); var ie = E('input', 'inp'); ie.type = 'email'; ie.maxLength = 200; ie.placeholder = 'nome@empresa.com.br'; ie.value = x.email || ''; ie.setAttribute('aria-label', 'E-mail de ' + (x.nome || 'contato'));
          var bs = B('os-btn sm pri', 'Salvar e-mail', function () {
            var v = ie.value.trim(); if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { msg('E-mail inválido.', true); return ie.focus(); }
            bs.disabled = true;
            wa('contato_email', {id: x.id, email: v}).then(function (y) { bs.disabled = false; if (!y.ok) return msg(y.erro || 'erro', true); msg(v ? 'E-mail salvo.' : 'E-mail apagado.'); osFicha(c.id); });
          });
          fe.appendChild(ie); fe.appendChild(bs); fe.appendChild(E('span', 'os-eq-p', 'Só para avisos. O e-mail dos códigos de verificação é o do cadastro do cliente.'));
          box.insertBefore(fe, row.nextSibling); ie.focus();
        }));
        if (ac.childNodes.length) row.appendChild(ac);
        box.appendChild(row);
      });
    };
    // quem recebe a régua de cobrança: o marcado ou, sem marcação, o 1º responsável verificado
    var RV = r.contatos.filter(function (x) { return x.perfil === 'responsavel' && x.ativo !== false && x.verificado; }).sort(function (a, b) { return String(a.criado_em || '').localeCompare(String(b.criado_em || '')) || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR') || String(a.telefone).localeCompare(String(b.telefone)); });
    COB = RV.filter(function (x) { return x.recebe_cobranca; })[0] || RV[0] || null;
    grupo('Responsável(is)', r.contatos.filter(function (x) { return x.perfil === 'responsavel'; }), true);
    grupo('Equipe do cliente', r.contatos.filter(function (x) { return x.perfil !== 'responsavel'; }), false);
  }
  function abaNotas(w, r) {
    if (!r.sql) { erro(w, 'Falta rodar o SQL do Studio OS no Supabase para usar as anotações.'); return; }
    var f = E('div', 'card'); var ta = E('textarea', 'inp'); ta.rows = 3; ta.placeholder = 'Anotação interna (só a equipe vê)'; ta.setAttribute('aria-label', 'Nova anotação'); ta.maxLength = 4000; f.appendChild(ta);
    var bt = BI('os-btn pri', null, 'Salvar anotação', function () {
      var t = ta.value.trim(); if (!t) return ta.focus(); bt.disabled = true;
      wa('nota_add', {cliente_id: r.cliente.id, texto: t}).then(function (x) { bt.disabled = false; if (!x.ok) return msg(x.erro || 'erro', true); r.notas.unshift(x.nota); r.linha.unshift({tipo: 'nota', em: x.nota.criado_em, texto: x.nota.texto, autor: x.nota.autor}); msg('Anotação salva.'); ficha(); });
    }); bt.style.marginTop = '8px'; f.appendChild(bt); w.appendChild(f);
    if (!r.notas.length) { vazio(w, 'Nenhuma anotação ainda.'); return; }
    r.notas.forEach(function (n) { var d = E('div', 'os-nota'); d.appendChild(E('p', null, n.texto)); d.appendChild(E('span', null, (NOMES[n.autor] || n.autor) + ' · ' + new Date(n.criado_em).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}))); w.appendChild(d); });
  }
  // cadastro (o formulário do WhatsApp, com CNPJ, e-mail do responsável, Asaas e números) num painel lateral
  function drawerCadastro(k) {
    var f = E('div', 'os-dr-fundo'), dr = E('div', 'os-dr'); dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-modal', 'true'); dr.setAttribute('aria-label', k.id ? 'Editar cadastro' : 'Novo cliente');
    var hd = E('div', 'os-dr-hd'); hd.appendChild(E('b', null, k.id ? 'Editar cadastro · ' + k.nome : 'Novo cliente')); hd.appendChild(BI('os-btn sm', 'x', 'Fechar', fecha)); dr.appendChild(hd);
    var bd = E('div', 'os-dr-bd'); dr.appendChild(bd);
    document.body.appendChild(f); document.body.appendChild(dr);
    requestAnimationFrame(function () { f.classList.add('on'); dr.classList.add('on'); });
    f.addEventListener('click', fecha);
    var esc = function (e) { if (e.key === 'Escape') fecha(); }; document.addEventListener('keydown', esc);
    if (!window.atAbrir) { bd.appendChild(E('p', null, 'Cadastro indisponível.')); return; }
    if (!k.id) { atAbrir('form', bd, {}, fecha); return; }
    sk(bd, 4);
    wa('clientes').then(function (r) {   // o formulário usa o cadastro completo (com os números)
      var x = r.ok ? r.lista.filter(function (y) { return y.id === k.id; })[0] : null;
      if (!x) { limpa(bd); erro(bd, 'Não foi possível abrir o cadastro: ' + (r.erro || 'cliente não encontrado')); return; }
      atAbrir('form', bd, x, fecha);
    });
    function fecha() { document.removeEventListener('keydown', esc); dr.remove(); f.remove(); CL.d = null; if ($('scrClientes').classList.contains('on')) osClientes(); if ($('scrFicha').classList.contains('on') && FC.id) osFicha(FC.id); }
  }

  // ================= Financeiro =================
  var FN = {d: null, f: 'todas'};
  function osFin() {
    var sc = limpa($('scrFin'));
    cab(sc, 'Financeiro', 'Cobranças do Asaas e régua do WhatsApp (só leitura do Asaas)', [B('os-btn', 'Simular a régua de hoje', function () {
      wa('regua_simular').then(function (r) { if (!r.ok) return msg(r.motivo || r.erro || 'erro', true); msg(r.etapas && r.etapas.length ? 'Hoje sairiam: ' + r.etapas.map(function (e) { return e.etapa + ' · ' + (e.cliente || ''); }).join('; ') : 'Hoje a régua não enviaria nada.'); });
    })]);
    var kp = E('div', 'os-kpis'); kp.id = 'osFinK'; sc.appendChild(kp); for (var i = 0; i < 4; i++) kp.appendChild(E('span', 'os-sk k', ''));
    var corpo = E('div'); corpo.id = 'osFinCorpo'; sc.appendChild(corpo); sk(corpo, 6);
    wa('financeiro').then(function (r) { FN.d = r; desenhaFin(); });
  }
  // tipo da cobrança: Automático (pela descrição do Asaas), Mensalidade ou Projeto
  function selTipo(c, depois) {
    var td = E('td'), sl = E('select', 'inp sm'); sl.setAttribute('aria-label', 'Tipo da cobrança de ' + c.cliente + ' (' + c.valor + ')');
    [['auto', 'Automático (' + (c.tipo === 'projeto' && !c.tipo_marcado ? 'projeto' : 'mensalidade') + ')'], ['mensalidade', 'Mensalidade'], ['projeto', 'Projeto (site)']].forEach(function (o) { var x = E('option', null, o[1]); x.value = o[0]; sl.appendChild(x); });
    sl.value = c.tipo_marcado ? c.tipo : 'auto'; if (c.descricao) sl.title = c.descricao;
    sl.addEventListener('click', function (ev) { ev.stopPropagation(); });
    sl.addEventListener('change', function () { sl.disabled = true; wa('cobranca_tipo', {pagamento: c.id, tipo: sl.value, cliente_id: c.cliente_id}).then(function (x) { sl.disabled = false; if (!x.ok) return msg(x.erro || 'erro', true); msg('Tipo da cobrança salvo.'); if (depois) depois(); }); });
    td.appendChild(sl); return td;
  }
  function desenhaFin() {
    var kp = limpa($('osFinK')), w = limpa($('osFinCorpo')), r = FN.d; if (!w) return;
    if (!r || !r.ok || !r.kpi) { erro(w, (r && r.erro) || 'Não foi possível carregar.', osFin); return; }
    if (!Array.isArray(r.cobrancas)) r.cobrancas = []; if (!Array.isArray(r.historico)) r.historico = [];
    var k = r.kpi;
    var k1 = kpi(kp, 'Recebido no mês', brl0(k.recebido), [tendencia(k.recebido, k.recebido_ant), k.meta ? E('span', null, 'meta ' + brl0(k.meta)) : null]); if (k.meta) barra(k1, k.recebido / k.meta * 100);
    kpi(kp, 'A receber', brl0(k.a_receber), [E('span', null, 'a vencer, até 45 dias')]);
    kpi(kp, 'Atrasado', brl0(k.atrasado), [E('span', k.atrasado ? 'dn' : null, r.cobrancas.filter(function (c) { return c.dias > 0; }).length + ' cobrança(s)')]);
    kpi(kp, 'Clientes pausados', String(k.pausados), [E('span', k.pausados ? 'dn' : null, k.pausados ? 'serviço em pausa por atraso' : 'nenhum')]);
    var F = {todas: function () { return true; }, atrasadas: function (c) { return c.dias > 0; }, semana: function (c) { return c.dias <= 0 && c.dias >= -7; }, pausados: function (c) { return c.status_cliente === 'pausado'; }};
    var ch = E('div', 'os-chips'); w.appendChild(ch);
    [['todas', 'Todas'], ['atrasadas', 'Atrasadas'], ['semana', 'Vencem em 7 dias'], ['pausados', 'Clientes pausados']].forEach(function (x) { var n = r.cobrancas.filter(F[x[0]]).length, b = B('os-chip' + (FN.f === x[0] ? ' on' : ''), null, function () { FN.f = x[0]; desenhaFin(); }); b.appendChild(document.createTextNode(x[1])); b.appendChild(E('span', 'n', String(n))); b.setAttribute('aria-pressed', FN.f === x[0] ? 'true' : 'false'); ch.appendChild(b); });
    var L = r.cobrancas.filter(F[FN.f]);
    if (!L.length) vazio(w, 'Nenhuma cobrança neste filtro.');
    else {
      var tw = E('div', 'os-tw'), t = E('table', 'os-t'); tw.appendChild(t);
      var th = E('thead'), tr = E('tr'); ['Cliente', 'Vencimento', 'Valor', 'Tipo', 'Situação', 'Régua', 'Próxima ação', ''].forEach(function (h, i) { var x = E('th', null, h); x.scope = 'col'; if (i === 2) x.style.textAlign = 'right'; tr.appendChild(x); }); th.appendChild(tr); t.appendChild(th);
      var tb = E('tbody'); t.appendChild(tb);
      L.forEach(function (c) {
        var r2 = E('tr'); if (c.cliente_id) { r2.tabIndex = 0; r2.addEventListener('click', function (ev) { if (ev.target.closest('button,a')) return; osFicha(c.cliente_id); }); } else r2.style.cursor = 'default';
        var c0 = E('td'); c0.appendChild(E('b', null, c.cliente)); r2.appendChild(c0);
        r2.appendChild(E('td', null, c.vencimento)); r2.appendChild(E('td', 'n', c.valor));
        r2.appendChild(selTipo(c, function () { osFin(); }));
        var c3 = E('td'); c3.appendChild(E('span', 'os-b ' + (c.dias > 0 ? 'er' : c.dias === 0 ? 'al' : ''), c.dias > 0 ? 'Atrasada ' + c.dias + 'd' : c.dias === 0 ? 'Vence hoje' : 'A vencer')); r2.appendChild(c3);
        r2.appendChild(E('td', null, c.etapas.length ? c.etapas.map(function (e) { return e.etapa + (e.simulado ? '*' : ''); }).join(' → ') : '—'));
        r2.appendChild(E('td', null, c.proxima));
        var c6 = E('td'); c6.style.whiteSpace = 'nowrap';
        if (c.link) { var a = E('a', 'os-btn sm', 'Asaas'); a.href = c.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; c6.appendChild(a); }
        if (c.proxima !== 'régua pulada' && c.dias > -4) c6.appendChild(B('os-btn sm', 'Pular régua', function () {
          hModal('Parar a régua desta cobrança?', c.cliente + ' · ' + c.valor + ' · vence ' + c.vencimento + '. Os avisos automáticos do WhatsApp param para esta cobrança (o Asaas continua igual).', null, [{t: 'Voltar', f: hFechar}, {t: 'Parar a régua', c: 'perigo', f: function () {
            hFechar(); wa('regua_pular', {pagamento: c.id}).then(function (x) { msg(x.ok ? 'Régua parada para esta cobrança.' : x.erro, !x.ok); if (x.ok) osFin(); });
          }}]);
        }));
        if (c.tipo === 'projeto' && c.dias > 0 && c.cliente_id) c6.appendChild(B('os-btn sm', 'Agendar aviso do site', function () { agendarAvisoSite(c); }));
        if (c.status_cliente === 'pausado') c6.appendChild(B('os-btn sm', 'Reativar cliente', function () { wa('cliente_status', {id: c.cliente_id, status: 'ativo'}).then(function (x) { msg(x.ok ? 'Cliente reativado.' : x.erro, !x.ok); if (x.ok) osFin(); }); }));
        r2.appendChild(c6); tb.appendChild(r2);
      });
      w.appendChild(tw);
      w.appendChild(E('p', 'card-sub', '* simulação (com WHATSAPP_ATIVO desligado nada sai para o cliente). Mensalidade: D-3, D0, D+2, D+5 (aviso de pausa), D+6 (pausa), D+10 (equipe). Projeto (site, entrada, aditivo): só D+2, D+5 (desenvolvimento do site pausado) e D+10, sem pausar o cliente. A régua vai só para quem recebe a cobrança (aba Equipe do cliente).'));
    }
    modelosNovos(w); avisosSiteLista(w);
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Histórico de envios da régua')); hd.appendChild(E('span', null, String(r.historico.length))); w.appendChild(hd);
    var H = E('div', 'os-list'); w.appendChild(H);
    if (!r.historico.length) vazio(H, 'Nenhum envio ainda.');
    r.historico.slice(0, 40).forEach(function (e) { H.appendChild(li((e.cliente || 'Cliente') + ' · ' + e.etapa, (e.detalhe || '') + '', rel(e.em), E('span', 'os-b ' + (e.simulado ? '' : 'ok'), e.simulado ? 'Simulação' : 'Enviado'))); });
  }

  // ---- modelos novos da Meta (aviso de pausa _v3 e aviso do site): status de aprovação + envio só desses 2
  var MOD_NOVOS = ['aviso_atraso_pausa_v3', 'site_pausado_dias'];
  var ST_TXT = {APPROVED: 'Aprovado', PENDING: 'Em análise', REJECTED: 'Recusado', PAUSED: 'Pausado', DISABLED: 'Desativado', 'não criado': 'Não enviado'};
  function modelosNovos(w) {
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Modelos novos na Meta')); hd.appendChild(E('span')); w.appendChild(hd);
    var c = E('div', 'card'); w.appendChild(c);
    c.appendChild(E('p', 'card-sub', 'aviso_atraso_pausa_v3: novo texto do aviso de pausa (D+5) da mensalidade. Enquanto não for aprovado, a régua continua com o modelo de hoje. site_pausado_dias: aviso do site pausado, só sai pelo "Agendar aviso do site".'));
    var L = E('div', 'os-list'); c.appendChild(L); sk(L, 2);
    wa('templates_status', {nomes: MOD_NOVOS}).then(function (r) {
      limpa(L); if (!r || !r.ok) return erro(L, (r && r.erro) || 'Não foi possível consultar a Meta.');
      if (r.erro) L.appendChild(E('p', 'card-sub', 'Meta: ' + r.erro));
      (r.lista || []).forEach(function (m) { L.appendChild(li(m.name, m.motivo && m.motivo !== 'NONE' ? 'motivo: ' + m.motivo : '', null, E('span', 'os-b ' + (m.status === 'APPROVED' ? 'ok' : m.status === 'REJECTED' ? 'er' : 'al'), ST_TXT[m.status] || m.status))); });
      var falta = (r.lista || []).filter(function (m) { return m.status === 'não criado'; }).map(function (m) { return m.name; });
      if (falta.length) c.appendChild(B('os-btn pri', 'Enviar para aprovação na Meta', function () {
        hModal('Enviar para aprovação?', 'Vai para a Meta só: ' + falta.join(' e ') + '. Nada é enviado a clientes. Os modelos já existentes não mudam.', null, [{t: 'Voltar', f: hFechar}, {t: 'Enviar para aprovação', f: function () {
          hFechar(); wa('templates_criar', {nomes: falta}).then(function (x) { if (!x.ok) return msg(x.erro || 'erro', true); msg(x.resultado.map(function (y) { return y.name + ': ' + (y.ja ? 'já existia' : y.ok ? 'enviado para aprovação' : 'erro ' + y.erro); }).join(' · ')); osFin(); });
        }}]);
      }));
    });
  }
  // ---- aviso do site pausado: agendar (data e hora) com resumo e confirmação na tela
  var dataHoraBR = function (iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}); };
  function agendarAvisoSite(c) {
    var dt;
    hModal('Agendar aviso do site', c.cliente + ' · ' + c.valor + ' · venceu ' + c.vencimento + '. Escolha a data e a hora. O aviso sai na primeira rodada automática depois disso (9h ou 18h). Para não chegar junto com o aviso de pausa da mensalidade (que sai às 9h), prefira 18h ou outro dia.', function (box) {
      var l = E('label', 'label', 'Data e hora (Brasília)'); l.htmlFor = 'osAvDt'; box.appendChild(l);
      dt = E('input', 'inp'); dt.id = 'osAvDt'; dt.type = 'datetime-local'; box.appendChild(dt);
    }, [{t: 'Voltar', f: hFechar}, {t: 'Ver resumo', f: function () {
      if (!dt.value) return dt.focus();
      var quando = dt.value;
      wa('site_aviso_previa', {pagamento: c.id, quando: quando + ':00-03:00'}).then(function (p) {
        if (!p.ok) return msg(p.erro || 'erro', true);
        var linhas = ['Cliente: ' + p.cliente.nome, 'Valor: ' + p.valor, 'Vencimento: ' + p.vencimento, 'Dias de pausa hoje: ' + p.dias + ' (no envio, conta até o dia)', 'Quem recebe: ' + (p.destinatario || 'ninguém (sem responsável verificado)'), 'Sai em: ' + dataHoraBR(p.rodada || quando), 'Modelo site_pausado_dias: ' + (ST_TXT[p.modelo_status] || p.modelo_status), p.wa_ativo ? 'WhatsApp LIGADO: vai para o cliente.' : 'WhatsApp em simulação (WHATSAPP_ATIVO desligado): nada sai para o cliente.'];
        var pode = p.aprovado && !!p.destinatario && p.link_ok;
        var refs = hModal('Confirmar o aviso do site?', pode ? 'Confira antes de confirmar.' : 'Não dá para agendar: ' + (!p.aprovado ? 'o modelo ainda não está aprovado na Meta.' : !p.destinatario ? 'o cliente não tem responsável verificado.' : 'o link da fatura não está no formato do Asaas.'), function (box) {
          linhas.forEach(function (t) { box.appendChild(E('div', 'card-sub', t)); });
        }, [{t: 'Voltar', f: hFechar}, {t: 'Confirmar agendamento', id: 'ok', f: function (b) {
          if (!pode) return; b.disabled = true;
          wa('site_aviso_agendar', {pagamento: c.id, quando: quando, confirmar: true}).then(function (x) { hFechar(); msg(x.ok ? 'Aviso agendado para ' + dataHoraBR(x.aviso.rodada) + '.' : x.erro, !x.ok); if (x.ok) osFin(); });
        }}]);
        if (!pode) refs.ok.disabled = true;
      });
    }}]);
  }
  function avisosSiteLista(w) {
    var hd = E('div', 'os-blk-hd'); hd.appendChild(E('h2', null, 'Avisos do site agendados')); var n = E('span', null, ''); hd.appendChild(n); w.appendChild(hd);
    var L = E('div', 'os-list'); w.appendChild(L); sk(L, 1);
    var STA = {agendado: 'Agendado', enviando: 'Enviando', enviado: 'Enviado', simulado: 'Simulação', cancelado: 'Cancelado', bloqueado: 'Bloqueado', erro: 'Erro'};
    wa('site_avisos').then(function (r) {
      limpa(L); if (!r || !r.ok) return erro(L, (r && r.erro) || 'Não foi possível carregar.');
      n.textContent = String((r.lista || []).filter(function (a) { return a.status === 'agendado'; }).length);
      if (!(r.lista || []).length) return vazio(L, 'Nenhum aviso agendado. Use "Agendar aviso do site" numa cobrança de projeto em atraso.');
      r.lista.forEach(function (a) {
        var row = li(a.cliente + ' · ' + a.valor, 'sai em ' + dataHoraBR(a.rodada) + (a.detalhe ? ' · ' + a.detalhe : '') + (a.dias ? ' · ' + a.dias + ' dias' : ''), null, E('span', 'os-b ' + (a.status === 'enviado' ? 'ok' : ['erro', 'bloqueado'].indexOf(a.status) > -1 ? 'er' : ''), STA[a.status] || a.status));
        if (a.status === 'agendado') row.appendChild(B('os-btn sm', 'Cancelar', function () { wa('site_aviso_cancelar', {id: a.id}).then(function (x) { msg(x.ok ? 'Aviso cancelado.' : x.erro, !x.ok); if (x.ok) osFin(); }); }));
        L.appendChild(row);
      });
    });
  }

  // ================= Ajustes (partes novas) =================
  var AJ = {sub: 'wa'};
  function osAjustes() {
    var w = $('osAjustes'); if (!w || EU() !== 'isaque') return;
    limpa(w);
    // metas
    var hd = E('div', 'sec-hd'); hd.appendChild(E('h2', 'sec', 'Metas')); hd.appendChild(E('span')); w.appendChild(hd);
    var c = E('div', 'card'); w.appendChild(c);
    var cp = function (rot, id, ph) { var f = E('div', 'field'); var l = E('label', 'label', rot); l.htmlFor = id; f.appendChild(l); var i = E('input', 'inp'); i.id = id; i.inputMode = 'decimal'; i.placeholder = ph; f.appendChild(i); c.appendChild(f); return i; };
    var m1 = cp('Recebido no mês (R$)', 'osMetaRec', 'ex.: 20000'), m2 = cp('Propostas fechadas no mês', 'osMetaFec', 'ex.: 4');
    c.appendChild(B('btn-out ok', 'Salvar metas', function () { wa('metas_salvar', {metas: {recebido_mes: m1.value, propostas_fechadas_mes: m2.value}}).then(function (r) { msg(r.ok ? 'Metas salvas.' : r.erro, !r.ok); }); }));
    wa('metas_get').then(function (r) { if (r.ok && r.metas) { m1.value = r.metas.recebido_mes || ''; m2.value = r.metas.propostas_fechadas_mes || ''; } });
    regrasPlanos(w);
    baseRespostas(w);
    testarBot(w);
    // usuários
    var hu = E('div', 'sec-hd'); hu.appendChild(E('h2', 'sec', 'Usuários')); hu.appendChild(E('span')); w.appendChild(hu);
    var cu = E('div', 'os-list'); w.appendChild(cu);
    cu.appendChild(li('Isaque', 'Tudo. Senha: variável ADMIN_PASSWORD no Vercel.', null, E('span', 'os-b ok', 'Administrador')));
    cu.appendChild(li('Ju', 'Início, Atendimento, Comercial e Clientes (sem Ajustes, Financeiro, Conteúdo e E-mails). Senha: variável ATENDIMENTO_SENHA_JU no Vercel.', null, E('span', 'os-b br', 'Atendimento')));
    w.appendChild(E('p', 'card-sub', 'Quem entra é reconhecido pela senha. 5 senhas erradas seguidas bloqueiam por 10 minutos. Mensagens, conversas assumidas e anotações ficam com o nome de quem fez.'));
    // notificações
    var hn = E('div', 'sec-hd'); hn.appendChild(E('h2', 'sec', 'Notificações no celular')); hn.appendChild(E('span')); w.appendChild(hn);
    var cn = E('div', 'card'); w.appendChild(cn);
    cn.appendChild(E('p', 'card-sub', 'Avisam quando chega mensagem para a equipe, quando alguém pede atendimento humano e quando um visitante novo escreve. Ative no app (abra /atendimento.html no celular e instale).'));
    var lb = E('label', 'ck-l'); var ck = E('input'); ck.type = 'checkbox'; ck.id = 'osPushTudo'; lb.appendChild(ck); lb.appendChild(E('span', null, 'Notificar todas as mensagens (inclusive as que a IA está respondendo)')); cn.appendChild(lb);
    ck.addEventListener('change', function () { wa('config_salvar', {chave: 'push_tudo', valor: ck.checked}).then(function (r) { msg(r.ok ? 'Salvo.' : r.erro, !r.ok); }); });
    wa('config').then(function (r) { if (r.ok && r.valores) ck.checked = r.valores.push_tudo === true; });
    var ap = E('a', 'btn-out'); ap.href = '/atendimento.html'; ap.style.marginTop = '10px'; ap.textContent = 'Abrir o app de atendimento'; cn.appendChild(ap);
    // WhatsApp e senhas do onboarding (telas que já existiam)
    var hw = E('div', 'sec-hd'); hw.appendChild(E('h2', 'sec', 'WhatsApp e onboarding')); hw.appendChild(E('span')); w.appendChild(hw);
    var sg = E('div', 'segm'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Qual ajuste'); sg.style.marginBottom = '12px';
    var box = E('div');
    [['wa', 'Atendimento (IA, modelos, horário)'], ['senhas', 'Senhas do onboarding']].forEach(function (x) { var b = B(AJ.sub === x[0] ? 'on' : '', x[1], function () { AJ.sub = x[0]; sg.querySelectorAll('button').forEach(function (y) { y.classList.toggle('on', y === b); y.setAttribute('aria-pressed', y === b ? 'true' : 'false'); }); abre(); }); b.setAttribute('aria-pressed', AJ.sub === x[0] ? 'true' : 'false'); sg.appendChild(b); });
    w.appendChild(sg); w.appendChild(box);
    function abre() { if (window.atAbrir) atAbrir(AJ.sub === 'wa' ? 'ajustes' : 'senhas', box); }
    abre();
  }

  // ---- Ajustes > Regras dos planos (fonte única que o bot usa) + status da Clicksign
  var RP = {d: null, sel: 'p2'};
  var RP_NUM = [['diarias_mes', 'Diárias de captação por mês'], ['horas_por_diaria', 'Horas por diária'], ['posts_feed_semana', 'Posts no feed por semana'], ['revisoes_por_material', 'Revisões por material']];
  var RP_BOOL = [['design', 'Design gráfico / artes sob demanda'], ['artes_tematicas', 'Artes temáticas (datas, feriados, aniversários)'], ['drone', 'Drone'], ['analise_semanal', 'Análise semanal'], ['reuniao_mensal', 'Reunião mensal']];
  var WEBHOOK_URL = 'https://proposta.studiopulga.com.br/api/clicksign/webhook';
  function regrasPlanos(w) {
    var hd = E('div', 'sec-hd'); hd.appendChild(E('h2', 'sec', 'Regras dos planos')); hd.appendChild(E('span')); w.appendChild(hd);
    var c = E('div', 'card'); c.id = 'osRP'; w.appendChild(c);
    c.appendChild(E('p', 'card-sub', 'É o que o bot do WhatsApp usa para responder o que o plano de cada cliente inclui. Campo marcado "A confirmar" o bot não afirma: diz que vai confirmar com a equipe e abre um alerta.'));
    var corpo = E('div'); c.appendChild(corpo); sk(corpo, 3);
    wa('planos_regras').then(function (r) { RP.d = r; desenhaRP(corpo); });
  }
  function desenhaRP(corpo) {
    limpa(corpo); var r = RP.d;
    if (!r || !r.ok) { erro(corpo, 'Não foi possível carregar as regras: ' + ((r && r.erro) || ''), function () { regrasPlanosRecarrega(); }); return; }
    if (!r.clicksign) r.clicksign = {}; if (!Array.isArray(r.lista)) r.lista = [];
    // Clicksign
    var cs = E('div', 'os-list'); cs.style.marginBottom = '14px'; corpo.appendChild(cs);
    cs.appendChild(li('Clicksign (API)', r.clicksign.token ? 'Token configurado na variável CLICKSIGN_TOKEN.' : 'Falta a variável CLICKSIGN_TOKEN no Vercel.', null, E('span', 'os-b ' + (r.clicksign.token ? 'ok' : 'er'), r.clicksign.token ? 'Ligada' : 'Desligada')));
    var wh = li('Webhook de contrato assinado', r.clicksign.webhook ? WEBHOOK_URL : 'Aguardando a variável CLICKSIGN_WEBHOOK_SECRET no Vercel. Endereço: ' + WEBHOOK_URL, null, E('span', 'os-b ' + (r.clicksign.webhook ? 'ok' : 'al'), r.clicksign.webhook ? 'Ativo' : 'Aguardando'));
    wh.appendChild(B('os-btn sm', 'Copiar endereço', function () { (navigator.clipboard ? navigator.clipboard.writeText(WEBHOOK_URL) : Promise.reject()).then(function () { msg('Endereço do webhook copiado.'); }, function () { prompt('Copie:', WEBHOOK_URL); }); }, 'Copiar endereço do webhook'));
    cs.appendChild(wh);
    if (!r.lista.length) { vazio(corpo, 'A tabela de regras ainda não existe.', ' Rode o SQL db/2026-12-03_clicksign_planos.sql no Supabase.'); }
    else {
      var sg = E('div', 'segm'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Qual plano'); sg.style.marginBottom = '12px'; corpo.appendChild(sg);
      var fb = E('div'); corpo.appendChild(fb);
      r.lista.forEach(function (p) {
        var b = B(RP.sel === p.plano ? 'on' : '', {v1: 'V1', p1: '01', p2: '02', p3: '03'}[p.plano] || p.plano, function () { RP.sel = p.plano; sg.querySelectorAll('button').forEach(function (y) { y.classList.toggle('on', y === b); y.setAttribute('aria-pressed', y === b ? 'true' : 'false'); }); formRP(fb); }, p.nome);
        b.setAttribute('aria-pressed', RP.sel === p.plano ? 'true' : 'false'); sg.appendChild(b);
      });
      if (!r.lista.some(function (p) { return p.plano === RP.sel; })) RP.sel = r.lista[0].plano;
      formRP(fb);
    }
    // regras comuns
    var hc = E('div', 'os-blk-hd'); hc.appendChild(E('h2', null, 'Regras comuns (valem para todos os planos)')); corpo.appendChild(hc);
    var fc = E('div', 'field'); var lc = E('label', 'label', 'Recesso, horário, prazos e aprovação (uma regra por linha)'); lc.htmlFor = 'osRPCom'; fc.appendChild(lc);
    var ta = E('textarea', 'inp'); ta.id = 'osRPCom'; ta.rows = 6; ta.maxLength = 3000; ta.value = typeof r.regras_comuns === 'string' ? r.regras_comuns : ''; fc.appendChild(ta); corpo.appendChild(fc);
    var ac = E('div', 'os-acs');
    ac.appendChild(B('btn-out ok', 'Salvar regras comuns', function () { wa('config_salvar', {chave: 'regras_comuns', valor: ta.value}).then(function (x) { msg(x.ok ? 'Regras comuns salvas.' : x.erro || 'erro', !x.ok); }); }));
    ac.appendChild(B('btn-out', 'Voltar ao padrão', function () { ta.value = r.padrao_comuns || ''; ta.focus(); msg('Texto padrão colocado. Clique em "Salvar regras comuns" para gravar.'); }));
    corpo.appendChild(ac);
  }
  function regrasPlanosRecarrega() { var c = $('osRP'); if (!c) return; var corpo = c.lastChild; sk(corpo, 3); wa('planos_regras').then(function (r) { RP.d = r; desenhaRP(corpo); }); }
  function formRP(fb) {
    limpa(fb);
    var p = RP.d.lista.filter(function (x) { return x.plano === RP.sel; })[0]; if (!p) return;
    var pend = Array.isArray(p.a_confirmar) ? p.a_confirmar.slice() : [], ctl = {};
    var g = E('div', 'os-rp-g'); fb.appendChild(g);
    var campo = function (k, rot, mk) {
      var f = E('div', 'os-rp-f' + (pend.indexOf(k) > -1 ? ' ac' : '')), id = 'osRP_' + k;
      var l = E('label', 'label', rot); l.htmlFor = id; f.appendChild(l);
      var inp = mk(); inp.id = id; f.appendChild(inp);
      var ck = E('label', 'ck-l os-rp-ck'); var cb = E('input'); cb.type = 'checkbox'; cb.checked = pend.indexOf(k) > -1; ck.appendChild(cb); ck.appendChild(E('span', null, 'A confirmar')); f.appendChild(ck);
      cb.addEventListener('change', function () { f.classList.toggle('ac', cb.checked); });
      ctl[k] = {inp: inp, cb: cb}; g.appendChild(f);
    };
    RP_NUM.forEach(function (x) { campo(x[0], x[1], function () { var i = E('input', 'inp'); i.inputMode = 'decimal'; i.value = p[x[0]] == null ? '' : String(p[x[0]]).replace('.', ','); i.placeholder = '—'; return i; }); });
    var opSel = function (ops, v) { var s = E('select', 'inp'); ops.forEach(function (o) { var op = E('option', null, o[1]); op.value = o[0]; s.appendChild(op); }); s.value = v; return s; };
    campo('stories', 'Stories', function () { return opSel([['', '—'], ['nenhum', 'Não incluso'], ['repost', 'Repost (não ilimitados)'], ['ilimitados', 'Ilimitados']], p.stories || ''); });
    RP_BOOL.forEach(function (x) { campo(x[0], x[1], function () { return opSel([['', '—'], ['sim', 'Incluso'], ['nao', 'Não incluso']], p[x[0]] === true ? 'sim' : p[x[0]] === false ? 'nao' : ''); }); });
    var txt = function (rot, id, v, rows, max) { var f = E('div', 'field'); var l = E('label', 'label', rot); l.htmlFor = id; f.appendChild(l); var t = E(rows ? 'textarea' : 'input', 'inp'); t.id = id; if (rows) t.rows = rows; t.maxLength = max; t.value = v || ''; f.appendChild(t); fb.appendChild(f); return t; };
    var so = txt('Observação dos stories', 'osRP_sobs', p.stories_obs, 0, 200);
    var ti = txt('Itens inclusos (um por linha)', 'osRP_inc', (p.inclusos || []).join('\n'), 6, 8000);
    var tn = txt('Não incluso (um por linha)', 'osRP_ni', (p.nao_inclusos || []).join('\n'), 4, 8000);
    var to = txt('Observações (fontes, conflitos)', 'osRP_obs', p.observacoes, 3, 1000);
    fb.appendChild(E('p', 'os-plano-tr', 'Última alteração: ' + ({isaque: 'Isaque', ju: 'Ju', sistema: 'valores iniciais'}[p.atualizado_por] || '—') + (p.updated_at ? ' em ' + dataBR(p.updated_at) : '') + '.'));
    var bs = B('btn-out ok', 'Salvar regras do ' + p.nome, function () {
      var o = {plano: p.plano, nome: p.nome, stories_obs: so.value, inclusos: ti.value, nao_inclusos: tn.value, observacoes: to.value, a_confirmar: []};
      Object.keys(ctl).forEach(function (k) { var v = ctl[k].inp.value; o[k] = v === '' ? null : v; if (ctl[k].cb.checked) o.a_confirmar.push(k); });
      bs.disabled = true;
      wa('planos_regras_salvar', {regras: o}).then(function (x) {
        bs.disabled = false; if (!x.ok) return msg(x.erro || 'Não foi possível salvar.', true);
        var i = RP.d.lista.indexOf(p); if (i > -1 && x.regras) RP.d.lista[i] = x.regras; msg('Regras do ' + p.nome + ' salvas.'); formRP(fb);
      });
    });
    fb.appendChild(bs);
  }

  // ---- Ajustes > Testar o bot (simulação: nada é enviado)
  var BATERIA = ['oi', 'qual o horário de atendimento?', 'vocês trabalham no fim de ano?', 'quantas diárias de gravação eu tenho por mês?', 'preciso remarcar a gravação de amanhã',
    'quanto tempo demora pra ficar pronto o vídeo?', 'posso pedir quantas alterações no vídeo?', 'quero mudar a música do reels', 'vocês fazem arte pra data comemorativa?', 'vocês postam stories todo dia?',
    'tem drone no meu plano?', 'quero um post extra essa semana', 'como aprovo o post?', 'como funciona o trello?', 'como mando os vídeos pra vocês?',
    'vocês me mandam os arquivos brutos?', 'vocês fazem tráfego pago?', 'como configuro a câmera do iphone?', 'e no android, como deixo em 4k?', 'meu vídeo ficou embaçado',
    'qual a melhor luz pra gravar?', 'o som ficou com eco', 'o vídeo ficou tremido', 'me manda a segunda via do boleto', 'meu pagamento atrasou, tem multa?',
    'quero cancelar o contrato', 'vocês garantem seguidores?', 'chegou um aviso de login no instagram', 'sou da equipe, o que posso pedir?', 'quero falar com alguém da equipe',
    // "já paguei" (simulação com cenário pronto; não consulta o Asaas nem envia nada)
    '[cenário: pago] já paguei', '[cenário: nao_pago] já fiz o pix', '[cenário: comprovante] (enviou a foto do comprovante)', '[cenário: desconhecido] paguei o boleto',
    '[cenário: sem_cobranca] já efetuei o pagamento', '[cenário: falha_asaas] mandei o comprovante',
    // modelos novos da Meta (só mostra o texto, não envia)
    '[modelo: aviso_atraso_pausa_v3]', '[modelo: site_pausado_dias]',
    // atendimento (26/12): status de post, cumprimento e agradecimento
    'o vídeo do feed de hoje foi postado?', 'quando sai o reels da gravação?', 'boa tarde, tudo bem?', 'obrigada!', 'menu'];
  var TB = {res: []};
  function testarBot(w) {
    var hd = E('div', 'sec-hd'); hd.appendChild(E('h2', 'sec', 'Testar o bot')); hd.appendChild(E('span')); w.appendChild(hd);
    var c = E('div', 'card'); c.id = 'osTB'; w.appendChild(c);
    c.appendChild(E('p', 'card-sub', 'Simulação: nada é enviado no WhatsApp e nenhuma conversa é criada. Com a IA ligada, cada pergunta usa a IA de verdade (conta no limite do mês).'));
    var g = E('div', 'os-nc'); c.appendChild(g);
    var sel = function (rot, op, val) { var l = E('label', 'os-eq-l'); l.appendChild(E('span', null, rot)); var i = E('select', 'inp'); op.forEach(function (o) { var e = E('option', null, o[1]); e.value = o[0]; i.appendChild(e); }); i.value = val; l.appendChild(i); g.appendChild(l); return i; };
    var sp = sel('Perfil', [['responsavel', 'Responsável'], ['equipe', 'Equipe do cliente'], ['visitante', 'Visitante']], 'responsavel');
    var spl = sel('Plano', [['v1', 'Plano V1'], ['p1', 'Plano 01'], ['p2', 'Plano 02'], ['p3', 'Plano 03'], ['', 'A confirmar']], 'p2');
    // cliente real (só leitura; usa plano, exceções e dados da ficha) e data simulada (recesso, feriado, fora do horário)
    var scl = sel('Cliente', [['', 'Cliente de teste (usa o Plano acima)']], '');
    wa('clientes').then(function (r) { if (!r || !r.ok) return; (r.lista || []).slice().sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome)); }).forEach(function (k) { var o = E('option', null, k.nome); o.value = k.id; scl.appendChild(o); }); });
    var ld = E('label', 'os-eq-l'); ld.appendChild(E('span', null, 'Simular data')); var sdt = E('input', 'inp'); sdt.type = 'datetime-local'; ld.appendChild(sdt); g.appendChild(ld);
    var atualizaPl = function () { spl.disabled = !!scl.value; }; scl.addEventListener('change', atualizaPl);
    var lq = E('label', 'os-eq-l'); lq.appendChild(E('span', null, 'Pergunta livre')); var iq = E('input', 'inp'); iq.maxLength = 500; iq.placeholder = 'Ex.: posso gravar no sábado?'; lq.appendChild(iq); c.appendChild(lq);
    var ac = E('div', 'os-nc-ac'); c.appendChild(ac);
    var st = E('p', 'card-sub'); st.setAttribute('aria-live', 'polite');
    var tab = E('div'); 
    var roda = function (L, bt) {
      bt.disabled = true; TB.res = []; var i = 0;
      var prox = function () {
        if (i >= L.length) { bt.disabled = false; st.textContent = 'Pronto: ' + TB.res.length + (TB.res.length === 1 ? ' resposta' : ' respostas') + ' (simulação).'; return; }
        var lote = L.slice(i, i + 3); i += lote.length; st.textContent = 'Testando ' + Math.min(i, L.length) + ' de ' + L.length + '…';
        wa('bot_testar', {perguntas: lote, perfil: sp.value, plano: spl.value, cliente_id: scl.value || null, data: sdt.value || null}).then(function (r) {
          if (!r.ok) { bt.disabled = false; st.textContent = r.erro || 'erro'; return; }
          TB.res = TB.res.concat(r.lista); desenha(); prox();
        });
      };
      limpa(tab); prox();
    };
    var b1 = B('os-btn', 'Perguntar', function () { if (!iq.value.trim()) return iq.focus(); roda([iq.value.trim()], b1); }); ac.appendChild(b1);
    var b2 = B('os-btn pri', 'Rodar as 30 perguntas', function () { roda(BATERIA, b2); }); ac.appendChild(b2);
    var b3 = B('os-btn', 'Exportar', function () {
      if (!TB.res.length) return msg('Rode o teste primeiro.', true);
      var esc = function (x) { return '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; };
      var csv = '﻿pergunta;resposta;origem;detalhe;perfil;plano;cliente;data simulada\n' + TB.res.map(function (x) { return [x.pergunta, x.resposta, x.origem, x.detalhe, sp.value, scl.value ? 'da ficha' : (spl.value || 'a confirmar'), scl.value ? scl.options[scl.selectedIndex].textContent : 'cliente de teste', sdt.value || 'agora'].map(esc).join(';'); }).join('\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = 'teste-do-bot.csv'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }); ac.appendChild(b3);
    c.appendChild(st); c.appendChild(tab);
    function desenha() {
      limpa(tab); var tw = E('div', 'os-tw'), t = E('table', 'os-t os-tb'); tw.appendChild(t);
      var th = E('thead'), tr = E('tr'); ['Pergunta', 'Resposta', 'Origem'].forEach(function (h) { var x = E('th', null, h); x.scope = 'col'; tr.appendChild(x); }); th.appendChild(tr); t.appendChild(th);
      var tb = E('tbody'); t.appendChild(tb);
      TB.res.forEach(function (x) {
        var r = E('tr'); r.appendChild(E('td', null, x.pergunta));
        var rr = E('td'); rr.appendChild(E('div', 'os-tb-r', x.resposta || '—')); if (x.detalhe) rr.appendChild(E('span', 'os-tb-d', x.detalhe)); r.appendChild(rr);
        var o = E('td'); o.appendChild(E('span', 'os-b ' + ({base: 'ok', IA: 'br', menu: '', erro: 'er'}[x.origem] || ''), {base: 'Base', IA: 'IA', menu: 'Menu', erro: 'Erro'}[x.origem] || x.origem)); r.appendChild(o);
        tb.appendChild(r);
      });
      tab.appendChild(tw);
    }
  }
  // ---- Ajustes > Base de respostas (o que o bot responde) + IA (modelo e limites)
  var KBS = {d: null, ed: null, q: ''};
  var PL_CURTO = {v1: 'V1', p1: '01', p2: '02', p3: '03'};
  function baseRespostas(w) {
    var hd = E('div', 'sec-hd'); hd.appendChild(E('h2', 'sec', 'Base de respostas')); hd.appendChild(E('span')); w.appendChild(hd);
    var c = E('div', 'card'); c.id = 'osKB'; w.appendChild(c);
    c.appendChild(E('p', 'card-sub', 'As respostas oficiais do bot do WhatsApp. O menu ("Enviar material", "Recesso e feriados") e a IA usam só o que está aqui, junto com as regras do plano e as exceções da ficha de cada cliente.'));
    var corpo = E('div'); c.appendChild(corpo); sk(corpo, 4);
    wa('kb_lista').then(function (r) { KBS.d = r; KBS.ed = null; desenhaKB(corpo); });
  }
  function desenhaKB(corpo) {
    limpa(corpo); var r = KBS.d;
    if (!r || !r.ok) { erro(corpo, 'Não foi possível carregar a base: ' + ((r && r.erro) || ''), function () { sk(corpo, 4); wa('kb_lista').then(function (x) { KBS.d = x; desenhaKB(corpo); }); }); return; }
    if (!Array.isArray(r.lista)) r.lista = [];
    var ia = r.ia || {};
    // IA
    var hi = E('div', 'os-blk-hd'); hi.appendChild(E('h2', null, 'IA (Claude)')); corpo.appendChild(hi);
    var li1 = E('div', 'os-list'); corpo.appendChild(li1);
    li1.appendChild(li('IA no atendimento', ia.ligada ? 'Respondendo mensagens livres de clientes verificados.' : !ia.ia_ativa ? 'Desligada: o bot fica no menu de opções. Para ligar, crie IA_ATIVA=true no Vercel.' : 'Falta a variável ANTHROPIC_API_KEY no Vercel.', null, E('span', 'os-b ' + (ia.ligada ? 'ok' : 'al'), ia.ligada ? 'Ligada' : 'Desligada')));
    if (typeof ia.gasto_usd === 'number') li1.appendChild(li('Gasto no mês', 'US$ ' + ia.gasto_usd.toFixed(2) + ' de US$ ' + Number(ia.limite_usd || 0).toFixed(2) + ' (limite total do mês)', null, null));
    var pm = ia.por_modelo || {}, dm = function (k, nome) { var u = pm[k] || {}; return nome + ': ' + (u.respostas || 0) + ' respostas · ' + (u.chamadas || 0) + ' chamadas · US$ ' + Number(u.custo_usd || 0).toFixed(2); };
    li1.appendChild(li('Respostas por modelo (mês)', dm('haiku', 'Haiku') + ' | ' + dm('sonnet', 'Sonnet'), null, null));
    var g = E('div', 'os-rp-g'); g.style.marginTop = '10px'; corpo.appendChild(g);
    var cp = function (rot, id, mk) { var f = E('div', 'os-rp-f'); var l = E('label', 'label', rot); l.htmlFor = id; f.appendChild(l); var i = mk(); i.id = id; f.appendChild(i); g.appendChild(f); return i; };
    var numI = function (v) { return function () { var x = E('input', 'inp'); x.inputMode = 'decimal'; x.value = v == null ? '' : String(v); return x; }; };
    var sm = cp('Modelo das perguntas simples', 'osIaMod', function () { var x = E('select', 'inp'); (ia.modelos || []).forEach(function (m) { var o = E('option', null, m.nome); o.value = m.id; x.appendChild(o); }); x.value = ia.modelo || ''; return x; });
    var it = cp('Máx. de tokens por resposta simples (100 a 1000)', 'osIaTok', numI(ia.max_tokens));
    var id = cp('Máx. de respostas da IA por conversa por dia', 'osIaDia', numI(ia.max_dia));
    var sa = cp('Perguntas abertas com o Sonnet', 'osIaAb', function () { var x = E('select', 'inp'); [['1', 'Ligado'], ['0', 'Desligado (tudo no modelo simples)']].forEach(function (o) { var op = E('option', null, o[1]); op.value = o[0]; x.appendChild(op); }); x.value = ia.aberto_ligado === false ? '0' : '1'; return x; });
    var ita = cp('Máx. de tokens por resposta aberta (200 a 1500)', 'osIaTokA', numI(ia.max_tokens_aberto));
    var lt = cp('Limite total do mês (US$)', 'osIaLim', numI(ia.limite_total_usd));
    var la = cp('Limite do Sonnet no mês (US$, dentro do total)', 'osIaLimA', numI(ia.limite_aberto_usd));
    corpo.appendChild(E('p', 'card-sub', 'Perguntas abertas, longas ou com várias dúvidas vão para o Sonnet (até ~6 frases). As outras ficam no modelo simples; se ele não tiver confiança, o Sonnet responde. Acabou o limite do Sonnet: tudo volta para o modelo simples. Acabou o limite total: o bot passa a conversa para a equipe.'));
    corpo.appendChild(B('btn-out ok', 'Salvar IA', function () {
      var dec = function (v) { return Number(String(v).replace(',', '.')); };
      Promise.all([wa('config_salvar', {chave: 'ia_modelo', valor: sm.value}), wa('config_salvar', {chave: 'ia_max_tokens', valor: Number(it.value)}), wa('config_salvar', {chave: 'ia_max_dia', valor: Number(id.value)}),
        wa('config_salvar', {chave: 'ia_aberto_ligado', valor: sa.value === '1'}), wa('config_salvar', {chave: 'ia_max_tokens_aberto', valor: Number(ita.value)}),
        wa('config_salvar', {chave: 'ia_limite_total_usd', valor: dec(lt.value)}), wa('config_salvar', {chave: 'ia_limite_aberto_usd', valor: dec(la.value)})]).then(function (rs) {
        var e = rs.filter(function (x) { return !x.ok; }); msg(e.length ? 'Confira os números: tokens simples de 100 a 1000, abertas de 200 a 1500, respostas por dia de 1 a 200 e limites de 0 a 1000.' : 'Configuração da IA salva.', !!e.length);
      });
    }));
    // respostas
    var hk = E('div', 'os-blk-hd'); hk.appendChild(E('h2', null, 'Respostas (' + r.lista.length + ')')); corpo.appendChild(hk);
    if (r.sem_sql) { vazio(corpo, 'A base ainda não existe.', ' Rode o SQL db/2026-12-03_kb_respostas.sql no Supabase.'); return; }
    var bar = E('div', 'os-acs'); corpo.appendChild(bar);
    var bu = E('input', 'inp'); bu.type = 'search'; bu.placeholder = 'Buscar tema ou palavra'; bu.setAttribute('aria-label', 'Buscar na base de respostas'); bu.value = KBS.q; bu.style.flex = '1'; bu.style.minWidth = '180px'; bar.appendChild(bu);
    bar.appendChild(BI('os-btn pri', 'plus', 'Nova resposta', function () { KBS.ed = {ativo: true, planos: [], palavras: [], ordem: 300}; desenhaKB(corpo); }));
    var box = E('div'); corpo.appendChild(box);
    var desenhaLista = function () {
      limpa(box); var q = norm(KBS.q);
      var L = r.lista.filter(function (x) { return !q || norm(x.tema + ' ' + x.resposta + ' ' + (x.palavras || []).join(' ')).indexOf(q) > -1; });
      if (!L.length) { vazio(box, 'Nada encontrado.'); return; }
      var ls = E('div', 'os-list'); box.appendChild(ls);
      L.forEach(function (x) {
        var row = B('os-li os-kb-li', null, function () { KBS.ed = JSON.parse(JSON.stringify(x)); desenhaKB(corpo); });
        var gg = E('div', 'g'); gg.appendChild(E('b', null, x.tema)); gg.appendChild(E('span', null, String(x.resposta || '').replace(/\s+/g, ' ').slice(0, 140))); row.appendChild(gg);
        var bd = E('span', 'os-kb-bd');
        if (!x.ativo) bd.appendChild(E('span', 'os-b', 'Inativa'));
        if (x.chave) bd.appendChild(E('span', 'os-b br', 'Menu'));
        if (x.encaminhar) bd.appendChild(E('span', 'os-b al', 'Vai p/ equipe'));
        if (x.planos && x.planos.length) bd.appendChild(E('span', 'os-b sem', 'Planos ' + x.planos.map(function (p) { return PL_CURTO[p] || p; }).join(', ')));
        row.appendChild(bd); ls.appendChild(row);
      });
    };
    bu.addEventListener('input', function () { KBS.q = bu.value.trim(); desenhaLista(); });
    if (KBS.ed) { box.appendChild(formKB(corpo)); return; }
    desenhaLista();
  }
  function formKB(corpo) {
    var x = KBS.ed, f = E('div', 'os-kb-form');
    f.appendChild(E('h3', null, x.id ? 'Editar resposta' : 'Nova resposta'));
    if (x.chave) f.appendChild(E('p', 'os-plano-tr', 'Usada pelo menu do WhatsApp (atalho "' + x.chave + '"). Pode editar o texto; para tirar do ar, desmarque "Ativa".'));
    var campo = function (rot, id, v, tipo, max, ph) { var d = E('div', 'field'); var l = E('label', 'label', rot); l.htmlFor = id; d.appendChild(l); var i = E(tipo === 'ta' ? 'textarea' : 'input', 'inp'); i.id = id; if (tipo === 'ta') i.rows = 6; i.maxLength = max; i.value = v || ''; if (ph) i.placeholder = ph; d.appendChild(i); f.appendChild(d); return i; };
    var tTema = campo('Tema', 'osKbTema', x.tema, null, 80);
    var tPerg = campo('Pergunta de exemplo', 'osKbPerg', x.pergunta_exemplo, null, 300, 'ex.: consigo remarcar a gravação?');
    var tResp = campo('Resposta (no tom do Studio: curta, próxima, sem prometer o que não está no contrato)', 'osKbResp', x.resposta, 'ta', 2000);
    var tCl = campo('Cláusula do contrato', 'osKbCl', x.clausula, null, 60, 'ex.: 6.3 a 6.5');
    var tPal = campo('Palavras-chave (separadas por vírgula)', 'osKbPal', (x.palavras || []).join(', '), null, 1200, 'ex.: remarcar, adiar, reagendar');
    var pl = E('fieldset', 'os-kb-pl'); pl.appendChild(E('legend', 'label', 'Vale para os planos (nenhum marcado = todos)')); f.appendChild(pl);
    var cks = {};
    Object.keys(PL_CURTO).forEach(function (k) { var lb = E('label', 'ck-l'); var ck = E('input'); ck.type = 'checkbox'; ck.checked = (x.planos || []).indexOf(k) > -1; lb.appendChild(ck); lb.appendChild(E('span', null, 'Plano ' + PL_CURTO[k])); pl.appendChild(lb); cks[k] = ck; });
    var mk = function (rot, v) { var lb = E('label', 'ck-l'); var ck = E('input'); ck.type = 'checkbox'; ck.checked = !!v; lb.appendChild(ck); lb.appendChild(E('span', null, rot)); f.appendChild(lb); return ck; };
    var cEnc = mk('Sempre passar para a equipe (o bot não negocia este assunto)', x.encaminhar);
    var cAt = mk('Ativa', x.ativo !== false);
    var ac = E('div', 'os-acs'); ac.style.marginTop = '12px'; f.appendChild(ac);
    var bs = B('btn-out ok', 'Salvar resposta', function () {
      var item = {id: x.id || undefined, tema: tTema.value, pergunta_exemplo: tPerg.value, resposta: tResp.value, clausula: tCl.value, palavras: tPal.value, encaminhar: cEnc.checked, ativo: cAt.checked, ordem: x.ordem,
        planos: Object.keys(cks).filter(function (k) { return cks[k].checked; })};
      bs.disabled = true;
      wa('kb_salvar', {item: item}).then(function (r) {
        bs.disabled = false; if (!r.ok) return msg(r.erro || 'Não foi possível salvar.', true);
        var L = KBS.d.lista, i = -1; L.forEach(function (y, j) { if (y.id === r.item.id) i = j; });
        if (i > -1) L[i] = r.item; else L.push(r.item);
        KBS.ed = null; msg('Resposta salva.'); desenhaKB(corpo);
      });
    });
    ac.appendChild(bs);
    ac.appendChild(B('btn-out', 'Cancelar', function () { KBS.ed = null; desenhaKB(corpo); }));
    if (x.id && !x.chave) {
      var bx = B('btn-out', 'Excluir', function () {
        if (!bx.dataset.conf) { bx.dataset.conf = '1'; bx.textContent = 'Confirmar exclusão'; bx.classList.add('dn'); return; }
        bx.disabled = true;
        wa('kb_excluir', {id: x.id}).then(function (r) { bx.disabled = false; if (!r.ok) return msg(r.erro || 'Não foi possível excluir.', true); KBS.d.lista = KBS.d.lista.filter(function (y) { return y.id !== x.id; }); KBS.ed = null; msg('Resposta excluída.'); desenhaKB(corpo); });
      });
      ac.appendChild(bx);
    }
    setTimeout(function () { try { tTema.focus(); } catch (e) {} }, 30);
    return f;
  }

  // ================= roteamento =================
  window.osTela = function (t) {
    if (t !== 'propostas') fechaDrawer();
    if (t === 'inicio') osInicio();
    else if (t === 'propostas') osComercial();
    else if (t === 'clientes') osClientes();
    else if (t === 'fin') osFin();
    else if (t === 'ajustes') osAjustes();
    else if (t === 'ajuda' && window.osAjudaTela) osAjudaTela();
  };
  var entrou = window.appEntrou;
  window.appEntrou = function () {
    perfil();
    var m = /ficha=([0-9a-f-]{36})/.exec(location.hash || '');
    if (entrou) entrou();
    if (m) osFicha(m[1]); else if (/^#(financeiro|fin)$/.test(location.hash) && EU() === 'isaque') irPara('fin'); else if (location.hash === '#atend') irPara('atend');
  };

  // ===== PARTE 4: arquivo automático do follow-up (Restaurar) =====
  function carregaRest() { return wa('follow_restauradas').then(function (r) { window.FOLLOW_REST = r && r.ok ? r.mapa : {}; }); }
  window.osRestaurarFollow = function (id) {
    wa('follow_restaurar', {id: id}).then(function (r) {
      if (!r.ok) return msg(r.erro || 'erro', true);
      window.FOLLOW_REST = window.FOLLOW_REST || {}; window.FOLLOW_REST[id] = r.restaurada_em || new Date().toISOString();
      msg('Proposta restaurada para o follow-up.'); if (window.renderInicioFollow) renderInicioFollow();
    });
  };
  // ===== PARTE 3: cliente novo a partir da proposta fechada =====
  function copiarTxt(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { msg(ok); }, function () { prompt('Copie:', t); }); }
  function painel(titulo) {
    var f = E('div', 'os-dr-fundo'), dr = E('div', 'os-dr'); dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-modal', 'true'); dr.setAttribute('aria-label', titulo);
    var hd = E('div', 'os-dr-hd'); hd.appendChild(E('b', null, titulo)); dr.appendChild(hd);
    var bd = E('div', 'os-dr-bd'); dr.appendChild(bd);
    document.body.appendChild(f); document.body.appendChild(dr); requestAnimationFrame(function () { f.classList.add('on'); dr.classList.add('on'); });
    var esc = function (e) { if (e.key === 'Escape') fecha(); }; document.addEventListener('keydown', esc); f.addEventListener('click', fecha);
    function fecha() { document.removeEventListener('keydown', esc); dr.remove(); f.remove(); }
    hd.appendChild(BI('os-btn sm', 'x', 'Fechar', fecha));
    return {bd: bd, fecha: fecha};
  }
  var PLANO_OP = [['v1', 'Plano V1 (de entrada)'], ['p1', 'Plano 01'], ['p2', 'Plano 02'], ['p3', 'Plano 03 (Completo)'], ['outro', 'Outro']];
  function planoDaProposta(p) {
    var e = String(p.escolha || ''); if (p.tipo === 'cardapio' || /entrada|v1/i.test(e)) return 'v1';
    var m = /(?:plano|p)\s*0?([123])\b/i.exec(e); return m ? 'p' + m[1] : '';
  }
  // abre o painel "Novo cliente" (só o Isaque). p = proposta (ou null para um rascunho já salvo: k = cliente)
  window.osNovoCliente = function (p, k) {
    if (EU() !== 'isaque') return;
    var P = painel('Novo cliente'), bd = P.bd; sk(bd, 6);
    var base = k ? Promise.resolve({ok: true, cliente: k}) : wa('novo_cliente_rascunho', {proposta_id: p && p.id});
    base.then(function (r) { limpa(bd); form(r && r.ok ? r.cliente : null); });
    function form(rasc) {
      var x = rasc || {}, pre = p || {};
      bd.appendChild(E('p', 'os-eq-p', rasc ? 'Continuando o rascunho salvo.' : 'Preenchido a partir da proposta. Confira e complete.'));
      var g = E('div', 'os-nc'); bd.appendChild(g); var F = {};
      var cpo = function (k2, rot, tipo, val, op) {
        var l = E('label', 'os-eq-l'); l.appendChild(E('span', null, rot)); var i;
        if (op) { i = E('select', 'inp'); op.forEach(function (o) { var e = E('option', null, o[1]); e.value = o[0]; i.appendChild(e); }); }
        else { i = E('input', 'inp'); i.type = tipo || 'text'; }
        if (val != null && val !== '') i.value = String(val); l.appendChild(i); g.appendChild(l); F[k2] = i; return i;
      };
      var valorPre = x.valor_mensal != null ? String(x.valor_mensal).replace('.', ',') : String(pre.valor || '').replace(/[^\d,.]/g, '');
      cpo('nome', 'Empresa', 'text', x.nome || pre.cliente);
      cpo('nicho', 'Nicho', null, x.nicho || ({arquiteto: 'arquiteto', loja: 'loja'}[pre.nicho] || ''), [['', '—'], ['arquiteto', 'Arquiteto'], ['loja', 'Loja'], ['construtora', 'Construtora'], ['planejados', 'Planejados'], ['automacao', 'Automação'], ['revestimento', 'Revestimento'], ['materiais', 'Materiais de construção'], ['outro', 'Outro']]);
      cpo('plano', 'Plano', null, x.plano || planoDaProposta(pre) || 'outro', PLANO_OP);
      cpo('valor_mensal', 'Valor mensal (R$)', 'text', valorPre);
      cpo('vencimento_dia', 'Vencimento', null, x.vencimento_dia || '', [['', '—'], ['10', 'Dia 10'], ['20', 'Dia 20']]);
      cpo('inicio_contrato', 'Início', 'date', x.inicio_contrato || '');
      cpo('duracao', 'Duração (meses)', 'number', x.fim_contrato ? '' : '12'); F.duracao.min = 1; F.duracao.max = 60;
      var cn = spDoc.mascarar(cpo('cnpj', 'CPF ou CNPJ', 'text', x.cnpj || ''));
      var bc = B('os-btn sm', 'Buscar CNPJ', function () {
        if (spDoc.dig(cn.value).length !== 14) return msg('A busca na Receita é só para CNPJ.', true);
        bc.disabled = true; bc.textContent = 'Buscando…';
        wa('cnpj_consultar', {cnpj: cn.value}).then(function (r) {
          bc.disabled = false; bc.textContent = 'Buscar CNPJ'; ehCnpj(); if (!r.ok) return msg(r.erro || 'não encontrado', true);
          F.razao_social.value = r.razao_social || ''; if (!F.nome_fantasia.value) F.nome_fantasia.value = r.nome_fantasia || ''; F.endereco.value = r.endereco || '';
          msg('Dados da Receita preenchidos' + (r.situacao && r.situacao !== 'ATIVA' ? ' (situação: ' + r.situacao + ')' : '') + '.', r.situacao && r.situacao !== 'ATIVA');
        });
      }); g.appendChild(bc);
      // a busca na BrasilAPI só existe para CNPJ: com CPF o botão fica desligado
      var ehCnpj = function () { var ok = spDoc.dig(cn.value).length === 14; bc.disabled = !ok; bc.title = ok ? '' : 'Só para CNPJ (14 números)'; };
      cn.addEventListener('input', ehCnpj); ehCnpj();
      cpo('razao_social', 'Razão social', 'text', x.razao_social || '');
      cpo('nome_fantasia', 'Nome fantasia', 'text', x.nome_fantasia || '');
      cpo('endereco', 'Endereço', 'text', x.endereco || '');
      cpo('nome_responsavel', 'Nome do responsável', 'text', x.nome_responsavel || '');
      cpo('email_responsavel', 'E-mail do responsável', 'email', x.email_responsavel || pre.email || '');
      cpo('telefone_responsavel', 'WhatsApp do responsável', 'tel', x.telefone_responsavel || pre.whatsapp || '');
      cpo('email_financeiro', 'E-mail financeiro', 'email', x.email_financeiro || '');
      cpo('instagram', 'Instagram', 'text', x.instagram || '');
      var ac = E('div', 'os-nc-ac'); bd.appendChild(ac);
      var envia = function (modo, bt) {
        var c = {}; ['nome', 'nicho', 'valor_mensal', 'vencimento_dia', 'inicio_contrato', 'cnpj', 'razao_social', 'nome_fantasia', 'endereco', 'nome_responsavel', 'email_responsavel', 'telefone_responsavel', 'email_financeiro', 'instagram'].forEach(function (k2) { c[k2] = F[k2].value.trim(); });
        c.nome_contato = c.nome_responsavel; if (x.fim_contrato && !F.duracao.value) c.fim_contrato = x.fim_contrato;
        bt.disabled = true;
        wa('novo_cliente', {modo: modo, cliente: c, plano: F.plano.value, duracao_meses: F.duracao.value, proposta_id: (p && p.id) || x.proposta_id || null, id: x.id || null}).then(function (r) {
          bt.disabled = false; if (!r.ok) return msg(r.erro || 'erro', true);
          if (modo === 'rascunho') { msg('Rascunho salvo. Termine depois pela ficha ou marcando "Fechou" de novo.'); P.fecha(); return; }
          msg(r.aviso || 'Cliente criado. Veja o checklist na ficha.'); P.fecha(); CL.d = null; osFicha(r.cliente.id);
        });
      };
      var b1 = B('os-btn', 'Salvar depois', function () { envia('rascunho', b1); }); ac.appendChild(b1);
      var b2 = BI('os-btn pri', 'plus', 'Criar cliente', function () { envia('criar', b2); }); ac.appendChild(b2);
    }
  };
  var PEND_QUEM = {isaque: 'Isaque', ju: 'Ju', contrato: 'contrato da Clicksign', sistema: 'sistema'};
  // checklist do cliente novo, no cartão da ficha
  window.osDesenhaPendCli = function (box, r) {
    var c = r.cliente, isa = EU() === 'isaque';
    if (isa && c.status === 'rascunho') {
      var rb = E('div', 'os-nc-rasc'); rb.appendChild(E('span', null, 'Cadastro em rascunho.'));
      rb.appendChild(B('os-btn sm pri', 'Continuar cadastro', function () { wa('clientes').then(function (y) { var k = y.ok ? y.lista.filter(function (z) { return z.id === c.id; })[0] : null; if (!k) return msg('Não foi possível abrir o rascunho.', true); window.osNovoCliente(null, Object.assign({proposta_id: r.proposta_id}, k)); }); }));
      box.appendChild(rb);
    }
    var L = r.pendencias; if (!L || !L.length) return;
    box.appendChild(E('h3', null, 'Pendências de cadastro'));
    var ul = E('div', 'os-ck'); box.appendChild(ul);
    L.forEach(function (it) {
      var row = E('div', 'os-ck-i' + (it.feito_em ? ' ok' : ''));
      var t = E('div', 'g'); t.appendChild(E('b', null, it.texto));
      if (it.feito_em) t.appendChild(E('span', null, 'Feito por ' + (PEND_QUEM[it.feito_por] || it.feito_por || '—') + ' em ' + new Date(it.feito_em).toLocaleString('pt-BR', {timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})));
      row.appendChild(t);
      var ac = E('div', 'os-eq-ac');
      if (it.tipo === 'asaas' && isa && !it.feito_em) ac.appendChild(BI('os-btn sm pri', 'money', 'Criar no Asaas', function () { confirmaAsaas(c); }));
      if (it.tipo === 'onboarding') ac.appendChild(B('os-btn sm', 'Copiar mensagem para o cliente', function () {
        wa('onb_senha_temp', {id: c.id}).then(function (y) { if (!y.ok) return msg(y.erro || 'erro', true); copiarTxt(y.mensagem, 'Mensagem copiada: senha ' + y.senha + ', vale até ' + y.validade + ' (1 uso).'); });
      }));
      var pode = isa || ['asaas', 'conta_azul'].indexOf(it.tipo) < 0;
      if (pode) ac.appendChild(B('os-btn sm', it.feito_em ? 'Desfazer' : 'Feito', function () {
        wa('pend_marcar', {cliente_id: c.id, tipo: it.tipo, feito: !it.feito_em}).then(function (y) { if (!y.ok) return msg(y.erro || 'erro', true); osFicha(c.id); });
      }));
      row.appendChild(ac); ul.appendChild(row);
    });
  };
  // tela de CONFIRMAÇÃO antes de criar cliente + assinatura no Asaas
  function confirmaAsaas(c) {
    var P = painel('Criar no Asaas'), bd = P.bd; sk(bd, 4);
    wa('asaas_preparar', {id: c.id}).then(function (r) {
      limpa(bd); if (!r.ok) { erro(bd, r.erro || 'erro'); return; }
      var k = r.confirmar;
      bd.appendChild(E('p', 'os-eq-p', 'Confira antes de criar. Vai criar o cliente (ou usar o que já existe com este CPF/CNPJ) e uma assinatura mensal (boleto ou Pix, à escolha do cliente).'));
      dl(bd, [['Cliente', k.cliente], [spDoc.tipo(k.cnpj), spDoc.fmt(k.cnpj)], ['Plano', k.plano], ['Valor', k.valor], ['Vencimento', 'dia ' + k.vencimento_dia], ['Início', k.inicio ? new Date(k.inicio + 'T12:00:00').toLocaleDateString('pt-BR') : '—'], ['1º vencimento', new Date(k.primeiro_vencimento + 'T12:00:00').toLocaleDateString('pt-BR')], ['Já existe no Asaas', k.ja_existe_no_asaas ? k.ja_existe_no_asaas + ' (será usado)' : '']]);
      if (k.ja_tem_assinatura) { erro(bd, 'Este cliente já tem assinatura no Asaas.'); return; }
      var ac = E('div', 'os-nc-ac'); bd.appendChild(ac);
      ac.appendChild(B('os-btn', 'Cancelar', P.fecha));
      var bt = BI('os-btn pri', 'money', 'Confirmar e criar no Asaas', function () {
        bt.disabled = true; bt.lastChild.textContent = 'Criando…';
        wa('asaas_criar', {id: c.id, confirmar: true}).then(function (y) { if (!y.ok) { bt.disabled = false; bt.lastChild.textContent = 'Confirmar e criar no Asaas'; return msg(y.erro || 'erro', true); } msg(y.assinatura_nova ? 'Cliente e assinatura criados no Asaas.' : 'Assinatura já existia: vinculada.'); P.fecha(); osFicha(c.id); });
      }); ac.appendChild(bt);
    });
  }
  // Início: "Pendências de cadastro"
  function desenhaPendCad(r) {
    var bx = $('osPendCad'); if (!bx) return; var hd = bx.previousSibling, L = r && r.ok ? r.lista : [];
    bx.style.display = L.length ? '' : 'none'; if (hd) hd.style.display = L.length ? '' : 'none'; $('osPendCadN').textContent = L.length ? String(L.length) : '';
    lista5(bx, L, function (x) { return li(x.nome + (x.rascunho ? ' (rascunho)' : ''), 'Falta: ' + x.faltam.join(' · '), null, E('span', 'os-b al', String(x.faltam.length)), function () { osFicha(x.cliente_id); }); }, function () { irPara('clientes'); }, ['', '']);
  }
  ['osBuscaBtn', 'osBuscaCel'].forEach(function (id) { var b = $(id); if (b) b.addEventListener('click', abreBusca); });
  window.osBusca = abreBusca;
  if (window.icoFill) icoFill($('navApp'));
})();
