import { html, brl, hoje, mesAtual, somaMes, somaDias, diasEntre, soMes, maiuscula, dataCurta, dataLonga, quando, MESES, inteiro, dec, pct } from '../util.js';
import { icone } from '../icones.js';
import { E, antiga } from '../estado.js';
import * as R from '../regras.js';
import * as V from '../veiculos.js';
import * as S from '../resumo.js';
import { colunas, medidor } from '../graficos.js';
import { temPin } from '../cofre.js';
import { comuns, secao, ver, vazio, din, grande, linhaLanc, bolinha, linhaAcao, linhaIr } from '../ui.js';

export function linhaVenc(i) {
  const id = i.tipo === 'fatura' ? `${i.f.conta.id}|${i.f.ym}` : i.l.id, conta = i.tipo === 'fatura' ? i.f.conta.conta_pagamento : i.l.conta;
  const sub = [i.atrasado ? 'venceu ' + quando(i.data) : quando(i.data), E.B.conta.get(conta)?.nome, i.estimado ? 'ainda aberta' : '', i.l?.parcelas > 1 && i.l.repete !== 'mensal' ? `${i.l.parcela} de ${i.l.parcelas}` : ''].filter(Boolean).join(' · ');
  return html`<div class="linha-dupla"><button type="button" class="linha ${i.atrasado ? 'atrasada' : ''}" data-a="${i.tipo === 'fatura' ? 'fatura' : 'lanc'}" data-id="${id}"><span class="dia"><b>${+i.data.slice(8)}</b><small>${MESES[+i.data.slice(5, 7) - 1]}</small></span><span class="meio"><b>${i.titulo}</b><small>${sub}</small></span><span class="dir"><b class="v">${brl(i.valor).slice(3)}</b></span></button><button type="button" class="redondo pago" data-a="${i.tipo === 'fatura' ? 'pagarFatura' : 'paguei'}" data-id="${id}" aria-label="Marcar ${i.titulo} como pago">${icone('certo')}</button></div>`;
}

// Régua dos próximos 30 dias: cada barra é o que sai naquele dia.
function regua(ag) {
  const h = hoje(), dias = Array.from({ length: 31 }, (_, i) => ({ d: somaDias(h, i), v: 0, ls: [] }));
  ag.forEach((a) => { const k = Math.max(0, diasEntre(h, a.data)); if (dias[k]) { dias[k].v += a.valor; dias[k].ls.push(a); } });
  const mx = Math.max(...dias.map((d) => d.v), 1), marcas = new Set([0]);
  dias.map((d, i) => [d.v, i]).filter(([v]) => v > 0).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (marcas.size < 5 && i < 29 && [...marcas].every((m) => Math.abs(m - i) >= 6)) marcas.add(i); });
  return html`<div class="regua" role="group" aria-label="Pagamentos dos próximos 30 dias">${dias.map((d, i) => html`<button type="button" class="${d.v ? 'tem' : ''}" ${d.v ? html`data-dica="${JSON.stringify([dataLonga(d.d), [...d.ls.slice(0, 6).map((a) => [a.titulo, brl(a.valor)]), ...(d.ls.length > 6 ? [[`e mais ${d.ls.length - 6}`, '']] : []), ['Total do dia', brl(d.v)]]])}"` : html`tabindex="-1"`} aria-label="${dataCurta(d.d)}${d.v ? ', ' + brl(d.v) : ''}"><i style="height:${d.v ? Math.max(9, Math.sqrt(d.v / mx) * 100).toFixed(1) : 0}%"></i>${marcas.has(i) ? html`<small>${i ? dataCurta(d.d).slice(0, 6) : 'hoje'}</small>` : ''}</button>`)}</div>`;
}

export const inicio = {
  titulo: () => dataLonga(hoje()).replace('hoje, ', ''), classe: 'inicio',
  desenhar() {
    const B = E.B, M = mesAtual(), M1 = somaMes(M, 1), saldo = R.saldoTotal(B), p0 = R.aPagar(B, M).total, p1 = R.aPagar(B, M1).total, livre = saldo - p0 - p1, ag = R.agenda(B, 30), av = S.pendencias(E, { temPin: temPin() });
    const sem = S.semana(B), dif = S.comparar(sem.total, sem.media), ent = R.soma(R.entradasDoMes(B, M)), gas = R.soma(R.gastosDoMes(B, M)), mx = Math.max(ent, gas, 1), orc = R.orcamentos(B, M), melhor = S.melhorCartao(B);
    const ultimos = B.lanc.filter((l) => l.data <= hoje() && !(l.parcela > 1) && l.situacao !== 'pendente').sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em)).slice(0, 6);
    return html`<div class="colunas-pagina"><div>
    <section class="heroi"><p class="h-rot">Em conta hoje</p><p class="h-valor">${grande(saldo)}</p>
      <div class="h-linhas"><a href="#/compromissos/${M}"><span>Falta pagar em ${soMes(M)}</span><b>${din(p0)}</b></a><a href="#/compromissos/${M1}"><span>Falta pagar em ${soMes(M1)}</span><b>${din(p1)}</b></a><p class="h-livre"><span>${livre < 0 ? 'Vai faltar' : 'Livre depois disso'}</span><b>${din(Math.abs(livre))}</b></p></div>
      ${regua(ag)}</section>
    ${av.length ? secao('Para resolver', html`<div class="grupo">${av.slice(0, av.length > 4 ? 3 : 4).map(avisoLinha)}</div>${av.length > 4 ? html`<details class="mais-itens"><summary>Ver mais ${av.length - 3}</summary><div class="grupo">${av.slice(3).map(avisoLinha)}</div></details>` : ''}`) : ''}
    ${secao('Próximos pagamentos', ag.length ? html`<div class="grupo">${ag.slice(0, 6).map(linhaVenc)}</div>` : vazio('Nada a pagar nos próximos 30 dias.'), ag.length ? ver('compromissos') : '')}
    ${secao('Últimos 7 dias', html`<div class="cartao"><p class="numerao">${din(sem.total)}${dif !== null ? html`<small>${Math.abs(dif) < 5 ? 'dentro do seu normal' : `${Math.abs(dif)}% ${dif > 0 ? 'acima' : 'abaixo'} da sua média`}</small>` : ''}</p>${colunas({ rotulos: sem.dias.map((d) => (d.d === hoje() ? 'hoje' : ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(d.d + 'T12:00').getDay()])), nomes: sem.dias.map((d) => dataLonga(d.d)), series: [{ nome: 'Compras', cor: 'var(--gasto)', valores: sem.dias.map((d) => d.v) }], altura: 110, numeros: false, vazio: 'Nenhuma compra lançada nesta semana.', desc: 'Compras por dia' })}<p class="nota">Compras do dia a dia, pela data da compra. Contas fixas e parcelas ficam de fora.</p></div>`)}
    </div><div>
    ${secao(maiuscula(soMes(M)), html`<div class="cartao"><div class="saldo-mes">${[['Entrou', ent, 'var(--entrada)'], ['Saiu', gas, 'var(--gasto)']].map(([n, v, c]) => html`<p><span>${n}</span><b>${din(v)}</b>${medidor(v / mx, { cor: c, rotulo: n })}</p>`)}<p class="sobra"><span>${ent - gas < 0 ? 'Saiu a mais' : 'Sobrou'}</span><b>${din(Math.abs(ent - gas))}</b></p></div>${orc.length ? html`<div class="orc-mini">${orc.slice(0, 3).map((o) => html`<a href="#/orcamentos"><span>${o.cat.icone} ${o.nome}</span><small class="v">${o.falta >= 0 ? `restam ${brl(o.falta)}` : `passou ${brl(-o.falta)}`}</small>${medidor(o.p)}</a>`)}</div>` : html`<p class="nota"><a href="#/orcamentos">Definir limite por categoria</a></p>`}</div>`, ver('painel', 'Abrir painel'))}
    ${secao('Contas', html`<div class="grupo">${R.contasCorrentes(B).map((c) => { const b = S.situacaoDoBanco(B, c), s = R.saldoConta(B, c); return html`<button type="button" class="linha" data-a="saldo" data-id="${c.id}">${bolinha(c.cor)}<span class="meio"><b>${c.nome}</b><small>${c.titular}</small></span><span class="dir"><b class="v ${s < 0 ? 'falta' : ''}">${brl(s)}</b>${b ? html`<small class="t-${b.tom}">${b.texto}</small>` : ''}</span></button>`; })}</div>`)}
    ${R.cartoes(B).length ? secao('Cartões', html`<div class="grupo">${R.cartoes(B).map((c) => { const f = R.fatura(B, c.id, R.faturaAtual(B, c)), usado = R.faturasDoCartao(B, c.id).filter((x) => x.ym >= mesAtual()).reduce((s, x) => s + x.restante, 0); return html`<a class="linha" href="#/faturas/${c.id}/${f.ym}">${bolinha(c.cor)}<span class="meio"><b>${c.nome}</b><small>fecha ${dataCurta(f.fech)} · vence ${dataCurta(f.venc)}</small>${c.limite > 0 ? medidor(usado / c.limite, { rotulo: `${pct(usado, c.limite)}% do limite usado` }) : ''}</span><span class="dir"><b class="v">${brl(f.total)}</b>${c.limite > 0 ? html`<small class="v">livre ${brl(Math.max(0, c.limite - usado))}</small>` : ''}</span></a>`; })}</div>${melhor ? html`<p class="nota">Comprando hoje, o ${melhor.c.nome} é o que mais demora a cobrar: vence só em ${dataCurta(melhor.venc)}, ${melhor.dias} dias.</p>` : ''}`, ver('faturas', 'Ver faturas')) : ''}
    ${secao('Veículos', html`<div class="grupo">${V.veiculosAtivos(B).map((v) => { const x = V.resumo(B, v), od = V.odometro(B, v), r = V.revisoes(B, v)[0], ruim = r && r.situacao === 'vencida'; return html`<a class="linha" href="#/veiculo/${v.id}"><span class="figura">${icone(v.tipo === 'moto' ? 'moto' : 'carro')}</span><span class="meio"><b>${v.nome}</b><small>${[od.km ? inteiro(od.km) + ' km' : '', x.kml ? dec(x.kml) + ' km/L' : ''].filter(Boolean).join(' · ') || 'sem abastecimentos ainda'}</small></span><span class="dir"><b class="v">${brl(x.mes)}</b><small>${ruim ? html`<span class="t-atencao">revisão vencida</span>` : 'em ' + soMes(M)}</small></span></a>`; })}${V.veiculosAtivos(B).length ? linhaAcao('abastecerJa', 'bomba', 'Abastecer', 'Litros, preço, posto e km') : linhaIr('veiculos', 'carro', 'Cadastrar carro ou moto', 'Abastecimentos, óleo e revisões num histórico só')}</div>`, V.veiculosAtivos(B).length ? ver('veiculos') : '')}
    ${secao('Últimos lançamentos', ultimos.length ? html`<div class="grupo">${ultimos.map((l) => linhaLanc(l))}</div>` : vazio('Nenhum lançamento ainda.', html`<button type="button" class="btn" data-a="novo">Lançar o primeiro</button>`), ver('extrato', 'Extrato'))}
    </div></div>`;
  },
  acoes: { falha: (el) => { E.falhas.splice(+el.dataset.id, 1); comuns.redesenhar(); } }
};
function avisoLinha(p) {
  const dentro = html`<span class="figura t-${p.tom}">${icone(p.ic)}</span><span class="meio"><b>${p.titulo}</b><small>${p.texto}</small></span>`;
  return p.ir ? html`<a class="linha" href="#/${p.ir}">${dentro}${icone('direita', 'seta')}</a>` : html`<button type="button" class="linha" data-a="${p.a}" data-id="${p.id}">${dentro}<span class="dir"><small>Entendi</small></span></button>`;
}
export const bandaAntiga = () => (antiga() ? html`<div class="faixa">${icone('info')}<p><b>A planilha ainda está na versão antiga.</b> Dá para ver tudo, mas para salvar é preciso atualizar o Apps Script (o passo a passo está no README).</p></div>` : '');
comuns.fatura = (el) => { const [c, ym] = el.dataset.id.split('|'); location.hash = `#/faturas/${c}/${ym}`; };
comuns.abastecerJa = () => comuns.abastecer({});
