// Peças que todas as telas usam: folha (janela), aviso, confirmação, linhas e campos.
import { html, pintar, $, $$, brl, paraCampo, dataCurta, nomeMes, corOk, lerValor } from './util.js';
import { icone } from './icones.js';
import { E, enviarComVolta } from './estado.js';
import * as R from './regras.js';

/* ---------------------------------------------------------------- eventos */
// data-a = toque, data-m = mudança, data-i = digitação. Cada tela ou folha diz o que faz em `acoes`.
export function ouvir(raiz, obter) {
  const liga = (evento, atributo) => raiz.addEventListener(evento, (ev) => {
    const el = ev.target.closest(`[data-${atributo}]`);
    if (!el || !raiz.contains(el) || el.disabled) return;
    const f = obter(el.dataset[atributo]);
    if (f) { if (evento === 'click' && el.tagName !== 'INPUT') ev.preventDefault(); f(el, ev); }
  });
  liga('click', 'a'); liga('change', 'm'); liga('input', 'i');
  raiz.addEventListener('submit', (ev) => { ev.preventDefault(); const f = obter(ev.target.dataset.enviar); if (f) f(ev.target, ev); });
}
export const comuns = {}; // ações que valem em qualquer lugar (abrir lançamento, ir para…)

/* ------------------------------------------------------------------ aviso */
let some = 0, avisoGuardado = null, aberta = null; // aberta = folha que está na frente
export function aviso(msg, { erro, acao, tempo } = {}) {
  const t = document.getElementById('aviso') || avisoGuardado, casa = aberta ? aberta.el : document.body; avisoGuardado = t;
  if (t.parentNode !== casa) casa.append(t); // com uma folha aberta, o aviso precisa ficar dentro dela para aparecer
  pintar(t, html`<span>${msg}</span>${acao ? html`<button type="button" class="aviso-acao">${acao.nome}</button>` : ''}`);
  t.className = 'aviso' + (erro ? ' erro' : ''); t.hidden = false; clearTimeout(some);
  if (acao) $('.aviso-acao', t).onclick = () => { t.hidden = true; acao.fn(); };
  some = setTimeout(() => { t.hidden = true; }, tempo || (acao ? 7000 : erro ? 5500 : 2600));
}
export const falha = (e) => aviso(e?.message || String(e), { erro: true });
export const avisoComVolta = (msg, volta) => aviso(msg, { acao: { nome: 'Desfazer', fn: () => { try { volta(); aviso('Desfeito'); } catch (e) { falha(e); } } } });
// Salva e mostra o aviso com "Desfazer". Devolve se deu certo.
export function fazer(msg, ...ops) {
  try { avisoComVolta(msg, enviarComVolta(...ops)); return true; } catch (e) { falha(e); return false; }
}

/* ------------------------------------------------------------------ folha */
export function folha({ titulo, corpo, acoes = {}, classe = '', aoFechar, depois }) {
  aberta?.fechar(true);
  const d = document.createElement('dialog'); d.className = 'folha ' + classe; d.setAttribute('aria-label', typeof titulo === 'string' ? titulo : 'Janela');
  const miolo = document.createElement('div'); miolo.className = 'folha-dentro'; d.append(miolo); document.body.append(d);
  const f = {
    el: d, foiFechada: false,
    desenhar() {
      const foco = document.activeElement, id = d.contains(foco) ? foco.id : '', pos = id && 'selectionStart' in foco && foco.type !== 'date' ? foco.selectionStart : null, rol = $('.folha-corpo', d)?.scrollTop || 0;
      const faixas = $$('[data-rola]', d).map((x) => [x.dataset.rola, x.scrollLeft]);
      pintar(miolo, html`<form class="folha-form" data-enviar="enviar" novalidate autocomplete="off"><header class="folha-topo"><h2>${typeof titulo === 'function' ? titulo() : titulo}</h2><button type="button" class="redondo" data-a="fechar" aria-label="Fechar">${icone('fechar')}</button></header>${corpo()}</form>`);
      const c = $('.folha-corpo', d); if (c) c.scrollTop = rol;
      faixas.forEach(([k, x]) => { const el = $(`[data-rola="${k}"]`, d); if (el) el.scrollLeft = x; });
      if (id) { const el = document.getElementById(id); el?.focus({ preventScroll: true }); if (pos !== null) try { el.setSelectionRange(pos, pos); } catch { /* campo sem cursor */ } }
      depois?.(d);
    },
    fechar(troca) { if (f.foiFechada) return; f.foiFechada = true; if (aberta === f) aberta = null; if (avisoGuardado && d.contains(avisoGuardado)) document.body.append(avisoGuardado); if (d.open) d.close(); d.remove(); if (!troca || aoFechar?.sempre) aoFechar?.(); }
  };
  ouvir(d, (nome) => acoes[nome] || (nome === 'fechar' ? () => f.fechar() : comuns[nome]));
  d.addEventListener('close', () => f.fechar());
  let noFundo = false, mexeu = false; // só fecha se o toque começou e terminou fora da folha, e nunca joga fora o que foi digitado
  d.addEventListener('input', () => { mexeu = true; });
  d.addEventListener('pointerdown', (ev) => { noFundo = ev.target === d; });
  d.addEventListener('click', (ev) => { if (ev.target !== d || !noFundo) return; if (mexeu) aviso('Para sair sem salvar, toque no X'); else f.fechar(); });
  aberta = f; f.desenhar(); d.showModal(); depois?.(d); // só depois de aparecer dá para medir e rolar até a ficha escolhida
  if (document.activeElement?.closest('.folha-topo')) document.activeElement.blur();
  return f;
}
export const fecharFolha = () => aberta?.fechar();
export const temFolha = () => !!aberta;

export function confirmar({ titulo, texto = '', sim = 'Confirmar', nao = 'Cancelar', perigo }) {
  return new Promise((ok) => {
    let r = false; const fim = () => ok(r); fim.sempre = true;
    const f = folha({ titulo, classe: 'pequena', aoFechar: fim, acoes: { sim: () => { r = true; f.fechar(); } },
      corpo: () => html`<div class="folha-corpo">${texto ? html`<p class="texto">${texto}</p>` : ''}</div><footer class="folha-pe"><button type="button" class="btn leve" data-a="fechar">${nao}</button><button type="button" class="btn ${perigo ? 'perigo' : ''}" data-a="sim">${sim}</button></footer>` });
  });
}
export function escolher({ titulo, texto, opcoes }) { // opções: {v, nome, sub, icone, perigo}
  return new Promise((ok) => {
    let r = null; const fim = () => ok(r); fim.sempre = true;
    const f = folha({ titulo, classe: 'pequena', aoFechar: fim, acoes: { pega: (el) => { r = opcoes[+el.dataset.id].v; f.fechar(); } },
      corpo: () => html`<div class="folha-corpo">${texto ? html`<p class="texto">${texto}</p>` : ''}<div class="grupo">${opcoes.map((o, i) => html`<button type="button" class="linha ${o.perigo ? 'perigo' : ''}" data-a="pega" data-id="${i}">${o.icone ? html`<span class="figura">${icone(o.icone)}</span>` : ''}<span class="meio"><b>${o.nome}</b>${o.sub ? html`<small>${o.sub}</small>` : ''}</span></button>`)}</div></div>` });
  });
}

/* ------------------------------------------------------------------ peças */
export const din = (v, sinal) => html`<span class="v">${brl(v, sinal)}</span>`;
export const grande = (v) => { const s = brl(v), i = s.lastIndexOf(','); return html`<span class="v">${s.slice(0, i)}<small>${s.slice(i)}</small></span>`; };
export const vazio = (texto, acao) => html`<div class="vazio"><p>${texto}</p>${acao || ''}</div>`;
export const secao = (titulo, corpo, lado = '') => html`<section class="secao"><header><h2>${titulo}</h2>${lado}</header>${corpo}</section>`;
export const ver = (ir, texto = 'Ver tudo') => html`<a class="ver" href="#/${ir}">${texto}</a>`;
export const selo = (tom, texto) => html`<span class="selo ${tom}">${texto}</span>`;
export const TOM_FATURA = { paga: 'bom', vencida: 'ruim', fechada: 'atencao', aberta: '', vazia: '' };
export const bolinha = (cor) => html`<i class="bolinha" style="--c:${corOk(cor)}"></i>`;
export const figCat = (c) => html`<span class="figura cat" style="--c:${corOk(c.cor)}">${c.icone || R.SEM_ICONE}</span>`;

// Linha de um lançamento. Gasto fica em tinta neutra; só entrada ganha cor.
export function linhaLanc(l, { data = true, conta = true, a = 'lanc' } = {}) {
  const B = E.B, c = B.conta.get(l.conta), cat = R.categoria(B, l.categoria, l.tipo === 'entrada' ? 'entrada' : 'despesa'), sub = [], v = B.veiculos.find((x) => x.id === l.veiculo);
  let fig = figCat(cat), sinal = '', cls = '';
  if (l.tipo === 'entrada' || l.valor < 0) { sinal = '+ '; cls = 'entrou'; sub.push(l.tipo === 'entrada' ? l.categoria : 'Estorno'); }
  else if (l.tipo === 'pagamento') { fig = html`<span class="figura">${icone('cartao')}</span>`; sub.push('Fatura' + (l.fatura ? ' ' + nomeMes(l.fatura) : '')); }
  else if (l.tipo === 'transferencia') { fig = html`<span class="figura">${icone('troca')}</span>`; sub.push('para ' + (B.conta.get(l.destino)?.nome || 'fora do app')); }
  else sub.push(l.categoria);
  if (conta) sub.push(c?.nome || l.conta); if (v) sub.push(v.nome);
  if (l.parcelas > 1 && l.repete !== 'mensal') sub.push(`${l.parcela} de ${l.parcelas}`);
  const espera = l.situacao === 'pendente' || R.aVencer(B, l);
  return html`<button type="button" class="linha ${espera ? 'futura' : ''}" data-a="${a}" data-id="${l.id}">${fig}<span class="meio"><b>${l.descricao || l.categoria || 'Sem descrição'}</b><small>${sub.filter(Boolean).join(' · ')}</small></span><span class="dir"><b class="v ${cls}">${sinal}${brl(Math.abs(l.valor)).slice(3)}</b><small>${[[espera ? 'a pagar' : '', data ? dataCurta(l.data) : ''].filter(Boolean).join(' '), l.repete === 'mensal' ? 'fixo' : ''].filter(Boolean).join(' · ')}</small></span></button>`;
}
export const linhaIr = (ir, ic, nome, sub, dir = '') => html`<a class="linha" href="#/${ir}"><span class="figura">${icone(ic)}</span><span class="meio"><b>${nome}</b>${sub ? html`<small>${sub}</small>` : ''}</span><span class="dir">${dir}</span>${icone('direita', 'seta')}</a>`;
export const linhaAcao = (a, ic, nome, sub, dir = '', extra = '') => html`<button type="button" class="linha" data-a="${a}" ${extra}><span class="figura">${icone(ic)}</span><span class="meio"><b>${nome}</b>${sub ? html`<small>${sub}</small>` : ''}</span><span class="dir">${dir}</span></button>`;
export const mesNav = (ym, longo = true) => html`<div class="mesnav"><button type="button" class="redondo" data-a="mes" data-id="-1" aria-label="Mês anterior">${icone('esquerda')}</button><strong>${nomeMes(ym, longo)}</strong><button type="button" class="redondo" data-a="mes" data-id="1" aria-label="Próximo mês">${icone('direita')}</button></div>`;
export const abas = (lista, atual, a = 'aba') => html`<div class="abas" role="tablist">${lista.map(([k, n]) => html`<button type="button" role="tab" aria-selected="${k === atual}" data-a="${a}" data-id="${k}">${n}</button>`)}</div>`;

/* ----------------------------------------------------------------- campos */
export const campo = (rotulo, entrada, dica = '') => html`<label class="campo"><span>${rotulo}</span>${entrada}${dica ? html`<small>${dica}</small>` : ''}</label>`;
export const texto = (id, valor, { ph = '', i = 'campo', tipo = 'text', max = 120, lista = '', extra = '' } = {}) => html`<input id="${id}" type="${tipo}" value="${valor ?? ''}" placeholder="${ph}" data-i="${i}" maxlength="${max}" ${lista ? html`list="${lista}"` : ''} ${extra}>`;
export const numeroCampo = (id, valor, { ph = '0,00', i = 'campo', casas = 2, sufixo = '', prefixo = '' } = {}) => html`<span class="com-sufixo">${prefixo ? html`<em>${prefixo}</em>` : ''}<input id="${id}" inputmode="decimal" enterkeyhint="done" value="${typeof valor === 'number' ? (valor ? paraCampo(valor, casas) : '') : valor ?? ''}" placeholder="${ph}" data-i="${i}" maxlength="16">${sufixo ? html`<em>${sufixo}</em>` : ''}</span>`;
export const lista = (id, opcoes, atual, { m = 'campo', vazio: v } = {}) => html`<select id="${id}" data-m="${m}">${v !== undefined ? html`<option value="">${v}</option>` : ''}${opcoes.map(([k, n]) => html`<option value="${k}" ${String(k) === String(atual ?? '') ? html`selected` : ''}>${n}</option>`)}</select>`;
export const chave = (id, ligado, nome, sub = '', a = 'virar') => html`<button type="button" class="linha chave" role="switch" aria-checked="${!!ligado}" data-a="${a}" data-id="${id}"><span class="meio"><b>${nome}</b>${sub ? html`<small>${sub}</small>` : ''}</span><i></i></button>`;
// Escolha por toque: [[valor, nome, cor?]]
export const fichas = (k, opcoes, atual, { a = 'ficha', rola = true, multi } = {}) => html`<div class="fichas ${rola ? 'rola' : ''}" ${rola ? html`data-rola="${k}"` : ''}>${opcoes.map(([v, n, cor, ic]) => html`<button type="button" class="ficha" aria-pressed="${multi ? atual.includes(v) : String(v) === String(atual ?? '')}" data-a="${a}" data-k="${k}" data-id="${v}">${cor ? bolinha(cor) : ''}${ic ? icone(ic) : ''}${n}</button>`)}</div>`;
export const pe = (texto2 = 'Salvar', extra = '') => html`<footer class="folha-pe">${extra}<button type="submit" class="btn">${texto2}</button></footer>`;
export const opcoesContas = (B, { cartoes = true, contas = true } = {}) => [...(cartoes ? R.cartoes(B) : []), ...(contas ? R.contasCorrentes(B) : [])].map((c) => [c.id, c.nome, corOk(c.cor)]);
export const valorDe = (s) => { const v = lerValor(s); return isNaN(v) ? 0 : v; };
export function mostrarFichaAtiva(d) { $$('.fichas.rola', d).forEach((f) => { const a = $('[aria-pressed="true"]', f); if (a && f.clientWidth && !f.dataset.visto) { f.dataset.visto = '1'; f.scrollLeft = Math.max(0, a.offsetLeft - f.clientWidth / 2 + a.clientWidth / 2); } }); }

/* --------------------------------------------------------- baixar arquivo */
export function baixar(nome, conteudo, tipo = 'text/csv') {
  const u = URL.createObjectURL(new Blob([conteudo], { type: tipo + ';charset=utf-8' })), a = document.createElement('a');
  a.href = u; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000);
}
