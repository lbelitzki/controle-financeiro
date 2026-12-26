import { html, brl, brlCurto, mesAtual, somaMes, nomeMes, soMes, maiuscula, MESES, pct, corOk, plural, arred } from '../util.js';
import { icone } from '../icones.js';
import { E } from '../estado.js';
import * as R from '../regras.js';
import { colunas, linha, barras, mini } from '../graficos.js';
import { comuns, mesNav, abas, secao, din, grande, linhaLanc, vazio, bolinha } from '../ui.js';

const P = { mes: '' };
const curto = (ym) => MESES[+ym.slice(5) - 1];
const quadro = (itens) => html`<div class="quadro">${itens.map(([n, v, sub, cls]) => html`<div><span>${n}</span><b class="${cls || ''}">${typeof v === 'number' ? html`<span class="v">${brl(v).replace('R$ ', '')}</span>` : v}</b>${sub ? html`<small>${sub}</small>` : ''}</div>`)}</div>`;
const notas = (ls) => html`<ul class="notas">${ls.map(([tom, ic, t]) => html`<li class="t-${tom}">${icone(ic)}<p>${t}</p></li>`)}</ul>`;
const b = (x) => html`<b class="v">${x}</b>`, forte = (x) => html`<b>${x}</b>`;
const comCat = (x, tipo) => { const c = R.categoria(E.B, x.nome, tipo); return { ...x, icone: c.icone, cor: corOk(c.cor), a: 'verCategoria', id: x.nome }; };

function atual() {
  const B = E.B, M = P.mes, J = R.janela(B, somaMes(M, -1)), gas = R.gastosDoMes(B, M), ent = R.entradasDoMes(B, M), tG = R.soma(gas), tE = R.soma(ent), temMedia = J.comDados.length > 0, eh = M === mesAtual();
  const cats = J.porCat('despesa', R.gastosDoMes, M).filter((x) => x.mes > 0.004).sort((a, c) => c.mes - a.mes), contas = B.contas.map((c) => ({ nome: c.nome, cor: corOk(c.cor), v: R.soma(gas.filter((l) => l.conta === c.id)) })).filter((x) => x.v > 0.004).sort((a, c) => c.v - a.v);
  const pessoas = Object.entries(R.somaPor(gas, (l) => B.conta.get(l.conta)?.titular || 'Sem titular')).filter(([, v]) => v > 0).sort((a, c) => c[1] - a[1]), parc = R.soma(gas.filter((l) => l.parcelas > 1 && l.repete !== 'mensal')), fixo = R.soma(gas.filter((l) => l.repete === 'mensal')), solto = arred(tG - parc - fixo);
  const maiores = gas.filter((l) => l.valor > 0).sort((a, c) => c.valor - a.valor).slice(0, 5), ns = [], acima = cats.filter((x) => x.media > 0.004 && x.mes - x.media > 50 && x.mes > x.media * 1.2).sort((a, c) => (c.mes - c.media) - (a.mes - a.media)), caiu = cats.filter((x) => x.media - x.mes > 80 && x.mes < x.media * 0.7).sort((a, c) => (c.media - c.mes) - (a.media - a.mes))[0];
  if (tE > 0.004) ns.push([tG > tE ? 'atencao' : 'bom', tG > tE ? 'alerta' : 'certo', html`Os gastos levaram ${b(pct(tG, tE) + '%')} do que entrou.`]);
  acima.slice(0, 2).forEach((x) => ns.push(['atencao', 'sai', html`${forte(x.nome)} está ${b(brl(x.mes - x.media))} acima da média dos meses anteriores.`]));
  if (caiu && !eh) ns.push(['bom', 'entra', html`${forte(caiu.nome)} ficou ${b(brl(caiu.media - caiu.mes))} abaixo da média.`]);
  if (contas.length > 1) ns.push(['info', 'cartao', html`${forte(contas[0].nome)} concentra ${b(pct(contas[0].v, tG) + '%')} dos gastos.`]);
  return html`${mesNav(M)}<section class="cartao destaque"><p class="rot">${tE - tG < 0 ? 'Saiu a mais do que entrou' : 'Sobrou no mês'}</p><p class="grandao ${tE - tG < 0 ? 't-atencao' : ''}">${grande(Math.abs(tE - tG))}</p>${quadro([['Entrou', tE], ['Saiu', tG], ['Gasto médio', J.mediaGas]])}</section>
    <div class="colunas-pagina"><div>${secao('Por categoria', html`<div class="cartao">${barras(cats.map((x) => ({ ...comCat(x), v: x.mes, marca: temMedia ? x.media : 0 })), { vazio: 'Nenhum gasto neste mês.', dicas: (x) => [['Neste mês', brl(x.mes)], ['Média', brl(x.media)]] })}${temMedia && cats.length ? html`<p class="nota">O traço marca a média dos meses anteriores. Toque para ver os lançamentos.</p>` : ''}</div>`)}
    ${secao('Do que é feito o gasto', html`<div class="cartao">${barras([{ nome: 'Dia a dia', v: solto, cor: 'var(--gasto)' }, { nome: 'Contas fixas', v: fixo, cor: 'var(--gasto)' }, { nome: 'Parcelas', v: parc, cor: 'var(--gasto)' }].filter((x) => x.v > 0.004), { vazio: 'Nenhum gasto neste mês.', dicas: (x) => [['Parte do mês', pct(x.v, tG) + '%'], ['Valor', brl(x.v)]] })}</div>`)}</div><div>
    ${ns.length ? secao('O que chama atenção', html`<div class="cartao">${notas(ns)}</div>`) : ''}
    ${secao('Por conta e cartão', html`<div class="cartao">${barras(contas, { vazio: 'Nenhum gasto neste mês.' })}</div>`)}
    ${pessoas.length > 1 ? secao('Por pessoa', html`<div class="cartao">${barras(pessoas.map(([nome, v]) => ({ nome, v, cor: 'var(--gasto)' })))}</div>`) : ''}
    ${maiores.length ? secao('Maiores gastos', html`<div class="grupo">${maiores.map((l) => linhaLanc(l))}</div>`) : ''}</div></div>`;
}

function projetado() {
  const B = E.B, X = R.projecao(B), J = X.J, n = J.comDados.length, ult = X.meses.at(-1), comp = X.meses.reduce((s, m) => s + m.comp, 0), med = X.meses.reduce((s, m) => s + m.total, 0) / X.meses.length, sobra = X.E.valor - med, ns = [], acaba = R.parcelasQueAcabam(B)[0];
  const neg = X.meses.find((m) => m.saldo < 0), aperto = [...X.meses].sort((a, c) => (a.ent - a.total) - (c.ent - c.total))[0];
  if (neg) ns.push(['ruim', 'alerta', html`Nesse ritmo o dinheiro acaba em ${forte(nomeMes(neg.ym, true))}. Para empatar, seria preciso gastar ${b(brl(-sobra))} a menos por mês.`]);
  else if (n) ns.push(['bom', 'certo', html`Nesse ritmo o saldo vai a ${b(brl(ult.saldo))} em ${nomeMes(ult.ym, true)}.`]);
  if (aperto?.total > 0) ns.push([aperto.ent < aperto.total ? 'atencao' : 'info', 'agenda', html`Mês mais apertado: ${forte(nomeMes(aperto.ym, true))}, com ${b(brl(aperto.total))} em gastos.`]);
  if (acaba) ns.push(['bom', 'entra', html`Em ${forte(nomeMes(acaba.ym, true))} terminam parcelas de ${b(brl(acaba.v))} por mês.`]);
  ns.push(['info', 'alvo', X.E.fonte === 'planejado' ? html`Entradas consideradas: ${b(brl(X.E.valor))} por mês (${B.plano.map((l) => l.descricao).join(' + ')}). A média real é ${b(brl(J.mediaEnt))}.` : html`Entradas consideradas: média de ${b(brl(J.mediaEnt))} por mês. Você pode informar o que espera receber em Mais › Entradas planejadas.`]);
  const cp = {}, vp = {}; X.meses.forEach((m) => Object.entries(R.somaPor(m.ls, (l) => l.categoria || 'Sem categoria')).forEach(([k, v]) => { cp[k] = (cp[k] || 0) + v / R.N_MESES; }));
  J.comDados.forEach((ym) => R.gastosDoMes(B, ym).filter((l) => !(l.parcelas > 1) && l.repete !== 'mensal').forEach((l) => { const k = l.categoria || 'Sem categoria'; vp[k] = (vp[k] || 0) + l.valor / n; }));
  const cats = [...new Set([...Object.keys(cp), ...Object.keys(vp)])].map((k) => comCat({ nome: k, c: cp[k] || 0, e: vp[k] || 0, v: (cp[k] || 0) + (vp[k] || 0) })).filter((x) => x.v > 0.5).sort((a, c) => c.v - a.v);
  return html`<section class="cartao destaque"><p class="rot">Saldo previsto em ${nomeMes(ult.ym, true)}</p><p class="grandao ${ult.saldo < 0 ? 't-ruim' : ''}">${grande(ult.saldo)}</p>${quadro([['Entra por mês', X.E.valor, X.E.fonte], ['Sai por mês', med, 'previsto'], [sobra < 0 ? 'Falta por mês' : 'Sobra por mês', Math.abs(sobra), '', sobra < 0 ? 't-atencao' : '']])}</section>
    <div class="colunas-pagina"><div>${secao('Saldo nos próximos meses', html`<div class="cartao">${linha({ cor: 'var(--saldo)', pontos: [{ rotulo: 'hoje', nome: 'Hoje, já sem o que falta pagar neste mês', v: X.inicio }, ...X.meses.map((m) => ({ rotulo: curto(m.ym), nome: nomeMes(m.ym, true), v: m.saldo, previsto: true }))], desc: 'Saldo previsto por mês' })}</div>`)}
    ${secao('Gastos previstos', html`<div class="cartao">${colunas({ rotulos: X.meses.map((m) => curto(m.ym)), nomes: X.meses.map((m) => nomeMes(m.ym, true)), empilhado: true, series: [{ nome: 'Já comprometido', cor: 'var(--gasto)', valores: X.meses.map((m) => m.comp) }, { nome: 'Dia a dia, pela média', cor: 'var(--gasto)', hachura: true, valores: X.meses.map((m) => m.est) }], linhas: [{ nome: 'Entradas esperadas', cor: 'var(--entrada)', valor: X.E.valor }], desc: 'Gastos previstos por mês' })}<p class="nota">Comprometido são parcelas, contas fixas e faturas já lançadas: ${din(comp)} em 6 meses.</p></div>`)}</div><div>
    ${secao('O que esperar', html`<div class="cartao">${notas(ns)}</div>`)}
    ${secao('Por categoria, por mês', html`<div class="cartao">${barras(cats, { dicas: (x) => [['Já comprometido', brl(x.c)], ['Dia a dia, pela média', brl(x.e)]] })}</div>`)}</div></div>
    <p class="nota centro">${n ? `Média de ${plural(n, 'mês', 'meses')}: ${nomeMes(J.comDados[0])} a ${nomeMes(J.comDados.at(-1))}.` : 'Ainda não há histórico: a projeção usa só o que já está lançado.'}</p>`;
}

function historico() {
  const B = E.B, J = R.janela(B, P.mes), n = J.comDados.length, sobra = J.mediaEnt - J.mediaGas, ns = [], rot = J.meses.map(curto), nomes = J.meses.map((m) => nomeMes(m, true)), contas = R.contasCorrentes(B);
  const cg = J.porCat('despesa', R.gastosDoMes).sort((a, c) => c.media - a.media), ce = J.porCat('entrada', R.entradasDoMes).sort((a, c) => c.media - a.media), saldos = J.comDados.map((m) => ({ rotulo: curto(m), nome: 'Fim de ' + nomeMes(m, true), v: contas.reduce((s, c) => s + R.saldoEm(B, c, R.fimDoMes(m)), 0) }));
  if (n) {
    const i = J.comDados.map((m) => J.meses.indexOf(m)), caro = [...i].sort((a, c) => J.gas[c] - J.gas[a])[0], bom = [...i].sort((a, c) => (J.ent[c] - J.gas[c]) - (J.ent[a] - J.gas[a]))[0];
    ns.push([sobra < 0 ? 'atencao' : 'bom', sobra < 0 ? 'alerta' : 'certo', sobra < 0 ? html`Em média saem ${b(brl(-sobra))} a mais do que entram por mês.` : html`Em média sobram ${b(brl(sobra))} por mês, ${pct(sobra, J.mediaEnt)}% do que entra.`]);
    ns.push(['info', 'sai', html`Mês mais caro: ${forte(nomes[caro])}, ${b(brl(J.gas[caro]))}.`]); if (n > 1 && J.ent[bom] - J.gas[bom] > 0) ns.push(['bom', 'entra', html`Melhor mês: ${forte(nomes[bom])}, sobrou ${b(brl(J.ent[bom] - J.gas[bom]))}.`]);
    if (n >= 4) { const k = Math.floor(n / 2), m = (ms, nome) => ms.reduce((s, ym) => s + R.soma(R.gastosDoMes(B, ym).filter((l) => l.categoria === nome)), 0) / ms.length, v = cg.map((x) => ({ x, d: m(J.comDados.slice(k), x.nome) - m(J.comDados.slice(0, k), x.nome) })).sort((a, c) => c.d - a.d); if (v[0]?.d > 50) ns.push(['atencao', 'sai', html`${forte(v[0].x.nome)} foi a categoria que mais subiu: ${b(brl(v[0].d))} por mês.`]); if (v.at(-1)?.d < -50) ns.push(['bom', 'entra', html`${forte(v.at(-1).x.nome)} foi a que mais caiu: ${b(brl(-v.at(-1).d))} por mês.`]); }
  }
  return html`${mesNav(P.mes)}<section class="cartao destaque"><p class="rot">${sobra < 0 ? 'Falta, em média, por mês' : 'Sobra, em média, por mês'}</p><p class="grandao ${sobra < 0 ? 't-atencao' : ''}">${grande(Math.abs(sobra))}</p>${quadro([['Entra por mês', J.mediaEnt, 'média'], ['Sai por mês', J.mediaGas, 'média']])}</section>
    <div class="colunas-pagina"><div>${secao('Entradas e gastos', html`<div class="cartao">${colunas({ rotulos: rot, nomes, series: [{ nome: 'Entradas', cor: 'var(--entrada)', valores: J.ent }, { nome: 'Gastos', cor: 'var(--gasto)', valores: J.gas }], desc: 'Entradas e gastos por mês' })}</div>`)}
    ${secao('Saldo no fim de cada mês', html`<div class="cartao">${linha({ cor: 'var(--saldo)', pontos: saldos, vazio: 'Preciso de pelo menos dois meses de dados.', desc: 'Saldo por mês' })}</div>`)}
    ${secao('Por conta e cartão', html`<div class="grupo">${J.porConta().map((x) => html`<div class="linha">${bolinha(x.c.cor)}<span class="meio"><b>${x.c.nome}</b><small>média ${din(x.media)}</small></span>${mini(x.vals, corOk(x.c.cor))}<span class="dir"><b class="v">${brlCurto(x.mes)}</b><small>${curto(P.mes)}</small></span></div>`)}</div>`)}</div><div>
    ${ns.length ? secao('Resumo do período', html`<div class="cartao">${notas(ns)}</div>`) : ''}
    ${secao('Gastos por categoria', html`<div class="cartao">${barras(cg.map((x) => ({ ...comCat(x), v: x.media, marca: x.mes })), { sufixo: html`<small>/mês</small>`, vazio: 'Sem gastos no período.', dicas: (x) => [['Média por mês', brl(x.media)], [maiuscula(soMes(P.mes)), brl(x.mes)], ['Total', brl(x.total)]] })}<p class="nota">Barra é a média; o traço é ${soMes(P.mes)}.</p></div>`)}
    ${secao('Entradas por categoria', html`<div class="cartao">${barras(ce.map((x) => ({ ...comCat(x, 'entrada'), a: '', v: x.media, marca: x.mes, cor: 'var(--entrada)' })), { sufixo: html`<small>/mês</small>`, vazio: 'Sem entradas no período.', dicas: (x) => [['Média por mês', brl(x.media)], [maiuscula(soMes(P.mes)), brl(x.mes)]] })}</div>`)}</div></div>`;
}

export const painel = {
  titulo: 'Painel',
  desenhar([aba]) { P.mes = P.mes || mesAtual(); aba = ['projetado', 'historico'].includes(aba) ? aba : 'atual'; if (!E.B.lanc.length) return vazio('Lance alguns gastos e entradas para ver o painel.'); return html`${abas([['atual', 'Mês'], ['projetado', 'Projetado'], ['historico', 'Histórico']], aba)}${{ atual, projetado, historico }[aba]()}`; },
  acoes: { aba: (el) => { location.replace('#/painel/' + el.dataset.id); }, mes: (el) => { P.mes = somaMes(P.mes, +el.dataset.id); comuns.redesenhar(); }, verCategoria: (el) => { el.dataset.mes = P.mes; comuns.verCategoria(el); } }
};
