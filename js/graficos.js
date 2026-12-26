// Gráficos em HTML e SVG simples: esticam com a tela, têm dica ao tocar e tabela com os números.
import { html, brl, brlCurto } from './util.js';

function passos(mn, mx, n = 4) { // marcas redondas que cobrem de mn a mx
  const bruto = (mx - mn) / n || 1, p = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].find((m) => m * p >= bruto - 1e-9) * p, saida = [];
  for (let v = Math.floor(mn / passo + 1e-9) * passo; v < mx + passo - 1e-9; v += passo) saida.push(Math.abs(v) < 1e-9 ? 0 : v);
  return saida;
}
const semR$ = (v) => brlCurto(v).replace('R$ ', ''); // no eixo o "R$" só ocuparia espaço: a dica e a tabela mostram
const pc = (x) => (Math.round(x * 100) / 100) + '%';
const dica = (titulo, linhas) => JSON.stringify([titulo, linhas]);
export const legenda = (itens) => html`<ul class="legenda">${itens.map((i) => html`<li><i class="${i.tipo || ''}" style="--c:${i.cor}"></i>${i.nome}</li>`)}</ul>`;
const tabela = (cab, linhas) => html`<details class="numeros"><summary>Ver os números</summary><div class="rolar"><table><thead><tr><th></th>${cab.map((c) => html`<th>${c}</th>`)}</tr></thead><tbody>${linhas.map(([n, ...vs]) => html`<tr><th>${n}</th>${vs.map((v) => html`<td class="v">${v}</td>`)}</tr>`)}</tbody></table></div></details>`;
const grade = (marcas, lo, hi, fmt) => marcas.map((m) => html`<div class="g-grade ${m === 0 ? 'zero' : ''}" style="bottom:${pc((m - lo) / (hi - lo) * 100)}"><span class="v">${fmt(m)}</span></div>`);

// series: [{nome, cor, valores, hachura}] · linhas: [{nome, cor, valor}] (referências horizontais)
// Rótulos de baixo: quando não cabem todos, mostra um a cada tantos, sempre com o último.
const eixo = (rs) => { const n = rs.length, passo = Math.ceil(n * (Math.max(...rs.map((r) => String(r).length), 1) * 6.3 + 7) / 262); return html`<div class="g-eixo">${rs.map((r, i) => html`<span>${(n - 1 - i) % passo ? '' : r}</span>`)}</div>`; };
export function colunas({ rotulos, nomes, series, empilhado, linhas = [], fmt = brl, curto = semR$, altura = 190, vazio = 'Sem dados ainda', numeros = true, desc = '' }) {
  const tot = rotulos.map((_, i) => (empilhado ? series.reduce((s, x) => s + Math.max(0, x.valores[i] || 0), 0) : Math.max(...series.map((x) => x.valores[i] || 0))));
  if (!tot.some((t) => t > 0.004)) return html`<p class="vazio">${vazio}</p>`;
  const refs = linhas.filter((l) => l.valor > 0), marcas = passos(0, Math.max(...tot, ...refs.map((l) => l.valor))), hi = marcas.at(-1), alt = (v) => pc(Math.max(0, v) / hi * 100);
  const varias = series.length + refs.length > 1;
  return html`<figure class="graf" style="--alt:${altura}px">${varias ? legenda([...series.map((s) => ({ nome: s.nome, cor: s.cor, tipo: s.hachura ? 'hachura' : '' })), ...refs.map((l) => ({ nome: l.nome, cor: l.cor, tipo: 'traco' }))]) : ''}
    <div class="g-area" role="group" aria-label="${desc}">${grade(marcas, 0, hi, curto)}<div class="g-cols">${rotulos.map((r, i) => html`<button type="button" class="g-col ${empilhado ? 'pilha' : ''}" data-dica="${dica(nomes?.[i] || r, [...series.map((s) => [s.nome, fmt(s.valores[i] || 0), s.cor]), ...(empilhado && series.length > 1 ? [['Total', fmt(tot[i])]] : [])])}" aria-label="${(nomes?.[i] || r) + ': ' + series.map((s) => s.nome + ' ' + fmt(s.valores[i] || 0)).join(', ')}">${(empilhado ? [...series].reverse() : series).map((s) => html`<i class="${s.hachura ? 'hachura' : ''}" style="--c:${s.cor};height:${alt(s.valores[i])}"></i>`)}</button>`)}</div>
    ${refs.map((l) => html`<div class="g-ref" style="bottom:${alt(l.valor)};--c:${l.cor}"></div>`)}</div>
    ${eixo(rotulos)}
    ${numeros ? tabela([...series.map((s) => s.nome), ...(empilhado && series.length > 1 ? ['Total'] : [])], rotulos.map((r, i) => [r, ...series.map((s) => fmt(s.valores[i] || 0)), ...(empilhado && series.length > 1 ? [fmt(tot[i])] : [])])) : ''}</figure>`;
}

// pontos: [{rotulo, nome, v, previsto}]
export function linha({ pontos, cor, serie = 'Saldo', fmt = brl, curto = semR$, altura = 190, vazio = 'Sem dados ainda', desdeZero = true, desc = '' }) {
  if (pontos.length < 2) return html`<p class="vazio">${vazio}</p>`;
  const vs = pontos.map((p) => p.v), marcas = passos(Math.min(...vs, desdeZero ? 0 : Infinity), Math.max(...vs, desdeZero ? 0 : -Infinity)), lo = marcas[0], hi = marcas.at(-1), n = pontos.length;
  const x = (i) => (i + 0.5) / n * 100, y = (v) => (1 - (v - lo) / (hi - lo)) * 100, cam = (ps) => ps.map((i, k) => (k ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(vs[i]).toFixed(2)).join('');
  const reais = [...pontos.keys()].filter((i) => !pontos[i].previsto), prev = [...pontos.keys()].filter((i) => pontos[i].previsto);
  return html`<figure class="graf" style="--alt:${altura}px">${prev.length ? legenda([{ nome: 'Hoje', cor }, { nome: 'Previsto', cor, tipo: 'traco' }]) : ''}
    <div class="g-area" role="group" aria-label="${desc}">${grade(marcas, lo, hi, curto)}<svg class="g-linha" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="--c:${cor}"><path d="${cam(reais)}"/>${prev.length ? html`<path class="prev" d="${cam([...reais.slice(-1), ...prev])}"/>` : ''}</svg>
    <div class="g-cols">${pontos.map((p) => html`<button type="button" class="g-pt" data-dica="${dica(p.nome || p.rotulo, [[p.previsto ? serie + ' previsto' : serie, fmt(p.v), cor]])}" aria-label="${(p.nome || p.rotulo) + ': ' + fmt(p.v)}"><i class="${p.previsto ? 'prev' : ''}" style="top:${pc(y(p.v))};--c:${cor}"></i></button>`)}</div></div>
    ${eixo(pontos.map((p) => p.rotulo))}${tabela([serie], pontos.map((p) => [p.rotulo, fmt(p.v)]))}</figure>`;
}

export const mini = (vals, cor, atual = vals.length - 1) => { const mx = Math.max(...vals, 0.01); return html`<span class="faisca" aria-hidden="true">${vals.map((v, i) => html`<i class="${i === atual ? 'on' : ''}" style="--c:${cor};height:${pc(Math.max(v > 0 ? 8 : 0, v / mx * 100))}"></i>`)}</span>`; };
// Barra de progresso: p de 0 a 1 (passou de 1 = estourou). marca = posição de referência.
export const medidor = (p, { cor = '', marca = null, rotulo = '' } = {}) => html`<span class="medidor ${p > 1 ? 'passou' : ''}" role="img" aria-label="${rotulo || Math.round(p * 100) + '%'}"><i style="width:${pc(Math.min(100, Math.max(0, p * 100)))}${cor ? ';--c:' + cor : ''}"></i>${marca !== null ? html`<b style="left:${pc(Math.min(100, marca * 100))}"></b>` : ''}</span>`;
// Lista de barras: [{nome, icone, cor, v, marca, sub, ir}]
export function barras(lista, { vazio = 'Nada por aqui', fmt = brl, max = 7, sufixo = '', dicas } = {}) {
  if (!lista.length) return html`<p class="vazio">${vazio}</p>`;
  const mx = Math.max(...lista.map((x) => Math.max(x.v, x.marca || 0)), 0.01);
  const item = (x) => html`<li>${html`<button type="button" class="barra" ${x.a ? html`data-a="${x.a}" data-id="${x.id ?? x.nome}"` : ''} ${dicas ? html`data-dica="${dica(x.nome, dicas(x))}"` : ''}><span class="b-nome">${x.icone ? html`<em>${x.icone}</em>` : ''}${x.nome}</span><span class="b-valor"><span class="v">${fmt(x.v)}</span>${sufixo}</span>${medidor(x.v / mx, { cor: x.cor, marca: x.marca > 0.004 ? x.marca / mx : null, rotulo: x.nome })}</button>`}</li>`;
  return html`<ul class="barras">${lista.slice(0, max).map(item)}</ul>${lista.length > max ? html`<details class="mais-itens"><summary>Ver mais ${lista.length - max}</summary><ul class="barras">${lista.slice(max).map(item)}</ul></details>` : ''}`;
}
