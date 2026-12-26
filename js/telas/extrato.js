import { html, brl, hoje, mesAtual, somaMes, dataLonga, norm, plural, soMes } from '../util.js';
import { icone } from '../icones.js';
import { E, preferir } from '../estado.js';
import * as R from '../regras.js';
import { comuns, mesNav, linhaLanc, vazio, fichas, din, bolinha, secao } from '../ui.js';

const X = { mes: '', tipo: '', conta: '', cat: '', busca: '' };
const TIPOS = [['', 'Tudo'], ['despesa', 'Gastos'], ['entrada', 'Entradas'], ['pagamento', 'Faturas pagas'], ['transferencia', 'Transferências']];
export function filtrar(o) { Object.assign(X, { mes: '', tipo: '', conta: '', cat: '', busca: '' }, o); }
const cabe = (l) => (!X.tipo || l.tipo === X.tipo) && (!X.conta || l.conta === X.conta || l.destino === X.conta) && (!X.cat || (l.categoria || 'Sem categoria') === X.cat);

export const extrato = {
  titulo: 'Extrato',
  desenhar() {
    const B = E.B, porData = E.ui.extrato === 'data', q = norm(X.busca); X.mes = X.mes || mesAtual();
    const primeira = (l) => !(l.parcelas > 1 && l.repete !== 'mensal' && R.ehCartao(B, l.conta) && l.grupo && B.grupos.get(l.grupo)[0] !== l);
    let ls = q ? B.lanc.filter((l) => cabe(l) && norm([l.descricao, l.categoria, l.origem, l.obs, B.conta.get(l.conta)?.nome, B.veiculos.find((v) => v.id === l.veiculo)?.nome, brl(l.valor)].join(' ')).includes(q))
      : (porData ? B.lanc.filter((l) => l.data.slice(0, 7) === X.mes && primeira(l)) : B.porMes.get(X.mes) || []).filter(cabe);
    const total = ls.length; ls = [...ls].sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em)).slice(0, q ? 150 : 1200);
    const antes = q || porData ? [] : ls.filter((l) => l.data < X.mes), doMes = antes.length ? ls.filter((l) => l.data >= X.mes) : ls;
    const vem = q ? [] : doMes.filter((l) => l.data > hoje()), foi = q ? ls : doMes.filter((l) => l.data <= hoje()), soma = (t) => R.soma(ls.filter((l) => l.tipo === t));
    const dias = (l2) => { const g = new Map(); l2.forEach((l) => g.set(l.data, [...(g.get(l.data) || []), l])); return [...g].map(([d, it]) => html`<h3 class="dia-titulo"><span>${dataLonga(d)}</span>${it.length > 1 ? html`<span class="v">${brl(R.soma(it.filter((l) => l.tipo === 'despesa')))}</span>` : ''}</h3><div class="grupo">${it.map((l) => linhaLanc(l, { data: false }))}</div>`); };
    const filtros = [X.conta, X.cat].filter(Boolean).length;
    return html`<label class="busca">${icone('busca')}<input id="x-busca" type="search" value="${X.busca}" placeholder="Buscar em todos os meses" data-i="busca" enterkeyhint="search"></label>
    ${q ? '' : mesNav(X.mes)}
    <div class="fichas rola" data-rola="xt">${TIPOS.map(([k, n]) => html`<button type="button" class="ficha" aria-pressed="${X.tipo === k}" data-a="tipo" data-id="${k}">${n}</button>`)}</div>
    <details class="filtros" ${filtros ? html`open` : ''}><summary>${icone('filtro')}Filtrar${filtros ? ` (${filtros})` : ''}</summary>
      <div class="campo"><span>Conta ou cartão</span>${fichas('conta', [['', 'Todos'], ...B.contas.filter(R.ativo).map((c) => [c.id, c.nome, c.cor])], X.conta, { a: 'filtro' })}</div>
      <div class="campo"><span>Categoria</span>${fichas('cat', [['', 'Todas'], ...[...new Set(B.categorias.map((c) => c.nome))].map((n) => [n, n])], X.cat, { a: 'filtro' })}</div>
      <div class="campo"><span>Compras no cartão aparecem</span>${fichas('modo', [['fatura', 'No mês da fatura'], ['data', 'No dia da compra']], porData ? 'data' : 'fatura', { a: 'modo', rola: false })}</div></details>
    <p class="resumo-linha"><span>${q ? plural(total, 'resultado', 'resultados') + (total > 150 ? ', mostrando 150' : '') : plural(total, 'lançamento', 'lançamentos')}</span>${soma('despesa') ? html`<span>gastos <b>${din(soma('despesa'))}</b></span>` : ''}${soma('entrada') ? html`<span>entradas <b class="entrou">${din(soma('entrada'))}</b></span>` : ''}</p>
    ${vem.length ? html`<details class="vem" ${foi.length ? '' : html`open`}><summary><span>Ainda vem em ${soMes(X.mes)}</span><b class="v">${brl(R.soma(vem.filter((l) => l.tipo === 'despesa')))}</b></summary>${dias([...vem].reverse())}</details>` : ''}
    ${foi.length ? dias(foi) : vem.length || antes.length ? '' : vazio(q ? 'Nada encontrado com essa busca.' : 'Nenhum lançamento neste mês com esses filtros.')}
    ${antes.length ? secao(`Comprado antes, cobrado em ${soMes(X.mes)}`, html`<div class="grupo">${antes.map((l) => linhaLanc(l))}</div>`, din(R.soma(antes.filter((l) => l.tipo === 'despesa')))) : ''}`;
  },
  acoes: {
    mes: (el) => { X.mes = somaMes(X.mes, +el.dataset.id); comuns.redesenhar(); }, tipo: (el) => { X.tipo = el.dataset.id; comuns.redesenhar(); },
    filtro: (el) => { X[el.dataset.k] = el.dataset.id; comuns.redesenhar(); }, modo: (el) => { preferir({ extrato: el.dataset.id }); comuns.redesenhar(); },
    busca: (el) => { X.busca = el.value; clearTimeout(extrato.t); extrato.t = setTimeout(() => comuns.redesenhar(), 220); }
  }
};
comuns.verCategoria = (el) => { filtrar({ cat: el.dataset.id, tipo: el.dataset.k || 'despesa', mes: el.dataset.mes || mesAtual() }); location.hash = '#/extrato'; };
export const contaChip = (c) => html`${bolinha(c.cor)}${c.nome}`;
