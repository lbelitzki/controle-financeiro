import { html, brl, brlCurto, mesAtual, somaMes, nomeMes, soMes, maiuscula, MESES, paraCampo } from '../util.js';

import { E } from '../estado.js';
import * as R from '../regras.js';
import { medidor } from '../graficos.js';
import { linhaVenc } from './inicio.js';
import { secao, vazio, din, bolinha, folha, pe, aviso, fazer, valorDe, figCat, grande, valorao } from './pecas_lancar.js';

export const compromissos = {
  titulo: 'Compromissos',
  desenhar([ym]) {
    const B = E.B, M = mesAtual(); ym = /^\d{4}-\d{2}$/.test(ym || '') ? ym : M;
    const meses = Array.from({ length: 6 }, (_, i) => somaMes(M, i)), itens = R.itensAPagar(B, ym), total = R.aPagar(B, ym), C = R.compromissos(B), acaba = R.parcelasQueAcabam(B);
    const porConta = {}; itens.forEach((i) => { const c = i.tipo === 'fatura' ? i.f.conta.conta_pagamento : i.l.conta; porConta[c] = (porConta[c] || 0) + i.valor; });
    const linhaP = (p) => html`<button type="button" class="linha" data-a="lanc" data-id="${p.prox.id}">${figCat(R.categoria(B, p.categoria))}<span class="meio"><b>${p.titulo}</b><small>${p.faltam === 1 ? 'última parcela' : `faltam ${p.faltam} de ${p.de}`} · até ${nomeMes(p.fim)}</small>${medidor(1 - p.faltam / p.de, { cor: 'var(--pri)', rotulo: `${p.de - p.faltam} de ${p.de} pagas` })}</span><span class="dir"><b class="v">${brl(p.valor)}</b><small class="v">resta ${brl(p.resta)}</small></span></button>`;
    return html`<div class="fichas rola meses" data-rola="cm">${meses.map((m) => html`<a class="ficha" href="#/compromissos/${m}" ${m === ym ? html`aria-current="true"` : ''}><b>${MESES[+m.slice(5) - 1]}</b><small class="v">${brlCurto(R.aPagar(B, m).total)}</small></a>`)}</div>
    <div class="colunas-pagina"><div><section class="cartao destaque"><p class="rot">${ym === M ? 'Falta pagar em ' : 'A pagar em '}${soMes(ym)}</p><p class="grandao">${grande(total.total)}</p><p class="nota">${total.totContas > 0.004 ? html`${din(total.totContas)} em contas` : ''}${total.totContas > 0.004 && total.totFaturas > 0.004 ? ' e ' : ''}${total.totFaturas > 0.004 ? html`${din(total.totFaturas)} em faturas` : ''}${ym > M && total.total > 0.004 ? ', por enquanto' : ''}</p></section>
    ${secao(ym === M ? 'Ainda este mês' : maiuscula(nomeMes(ym, true)), itens.length ? html`<div class="grupo">${itens.map(linhaVenc)}</div>` : vazio(ym === M ? 'Tudo pago neste mês.' : 'Nada lançado para este mês.'))}
    ${itens.length > 1 ? secao('De qual conta sai', html`<div class="grupo">${Object.entries(porConta).sort((a, b) => b[1] - a[1]).map(([id, v]) => { const c = B.conta.get(id), s = c ? R.saldoConta(B, c) : 0; return html`<div class="linha">${bolinha(c?.cor)}<span class="meio"><b>${c?.nome || 'Conta não definida'}</b><small>${c ? html`hoje tem ${din(s)}` : 'diga no cadastro do cartão qual conta paga a fatura'}</small></span><span class="dir"><b class="v">${brl(v)}</b>${c && ym <= somaMes(M, 1) && s < v ? html`<small class="t-atencao v">faltam ${brl(v - s)}</small>` : ''}</span></div>`; })}</div>`) : ''}</div><div>
    ${secao('Empréstimos', C.dividas.length ? html`<div class="grupo">${C.dividas.map(linhaP)}</div>` : vazio('Nenhum empréstimo lançado.'), C.dividas.length ? html`<b class="v">${brl(C.dividasMes)}/mês</b>` : '')}
    ${secao('Contas fixas', C.fixas.length ? html`<div class="grupo">${C.fixas.map((p) => html`<button type="button" class="linha" data-a="lanc" data-id="${p.prox.id}">${figCat(R.categoria(B, p.categoria))}<span class="meio"><b>${p.titulo}</b><small>${R.ehCartao(B, p.prox.conta) ? 'no cartão' : 'todo dia ' + p.dia} · ${p.conta?.nome || ''}</small></span><span class="dir"><b class="v">${brl(p.valor)}</b></span></button>`)}</div>` : vazio('Marque "Todo mês" ao lançar luz, internet, mensalidades…'), C.fixas.length ? html`<b class="v">${brl(C.fixasMes)}/mês</b>` : '')}
    ${secao('Compras parceladas', C.compras.length ? html`<div class="grupo">${C.compras.slice(0, 12).map(linhaP)}</div>${C.compras.length > 12 ? html`<details class="mais-itens"><summary>Ver mais ${C.compras.length - 12}</summary><div class="grupo">${C.compras.slice(12).map(linhaP)}</div></details>` : ''}` : vazio('Nenhuma compra parcelada em aberto.'), C.compras.length ? html`<b class="v">${brl(C.comprasMes)}/mês</b>` : '')}
    ${acaba.length ? secao('Quando alivia', html`<div class="grupo">${acaba.slice(0, 4).map((x) => html`<div class="linha"><span class="dia"><b>${MESES[+x.ym.slice(5) - 1]}</b><small>${x.ym.slice(0, 4)}</small></span><span class="meio"><b class="v">${brl(x.v)} a menos por mês</b><small>${[...new Set(x.ls.map((l) => l.descricao))].slice(0, 3).join(', ')}</small></span></div>`)}</div>`) : ''}</div></div>`;
  }
};

export const orcamentos = {
  titulo: 'Limites por categoria',
  desenhar() {
    const B = E.B, M = mesAtual(), J = R.janela(B, somaMes(M, -1)), med = Object.fromEntries(J.porCat('despesa', R.gastosDoMes, M).map((x) => [x.nome, x])), com = R.orcamentos(B, M), sem = B.categorias.filter((c) => c.tipo === 'despesa' && !(c.limite > 0)).map((c) => ({ c, mes: med[c.nome]?.mes || 0, media: med[c.nome]?.media || 0 })).sort((a, b) => b.media - a.media);
    const lim = com.reduce((s, o) => s + o.limite, 0), gas = com.reduce((s, o) => s + o.v, 0);
    return html`${com.length ? html`<section class="cartao destaque"><p class="rot">Gasto em ${soMes(M)} nas categorias com limite</p><p class="grandao">${grande(gas)}</p>${medidor(gas / lim)}<p class="nota">de ${din(lim)}</p></section><div class="grupo">${com.map((o) => html`<button type="button" class="linha" data-a="limite" data-id="${o.nome}">${figCat(o.cat)}<span class="meio"><b>${o.nome}</b><small class="v">${brl(o.v)} de ${brl(o.limite)}</small>${medidor(o.p)}</span><span class="dir"><b class="v ${o.falta < 0 ? 't-atencao' : ''}">${brl(Math.abs(o.falta))}</b><small>${o.falta < 0 ? 'passou' : 'restam'}</small></span></button>`)}</div>` : html`<p class="intro">Escolha quanto quer gastar por mês em cada categoria. O app avisa no Início quando chegar perto.</p>`}
    ${secao('Sem limite', html`<div class="grupo">${sem.map(({ c, mes, media }) => html`<button type="button" class="linha" data-a="limite" data-id="${c.nome}">${figCat(c)}<span class="meio"><b>${c.nome}</b><small>${media > 0 ? html`média ${din(media)}/mês` : 'sem gastos recentes'}</small></span><span class="dir">${mes > 0 ? html`<b class="v">${brl(mes)}</b>` : ''}<small>definir</small></span></button>`)}</div>`)}`;
  },
  acoes: {
    limite: (el) => {
      const B = E.B, c = B.categorias.find((x) => x.nome === el.dataset.id && x.tipo === 'despesa'), J = R.janela(B, somaMes(mesAtual(), -1)), m = J.porCat('despesa', R.gastosDoMes).find((x) => x.nome === c.nome)?.media || 0, F = { valor: c.limite ? paraCampo(c.limite) : '' };
      const gravar = (v) => { if (fazer(v ? 'Limite salvo' : 'Limite removido', { acao: 'salvarCategoria', item: { nome: c.nome, tipo: 'despesa', limite: v || '' } })) f.fechar(); };
      const f = folha({ titulo: `${c.icone} ${c.nome}`, classe: 'pequena', corpo: () => html`<div class="folha-corpo">${valorao(F, 'Limite por mês')}${m > 1 ? html`<div class="fichas">${[1, 0.9, 0.8].map((k) => { const v = Math.round(m * k / 10) * 10; return html`<button type="button" class="ficha" data-a="usar" data-id="${v}">${k === 1 ? 'Sua média' : `${Math.round((1 - k) * 100)}% a menos`}: ${brl(v)}</button>`; })}</div>` : ''}</div>${pe('Salvar', c.limite ? html`<button type="button" class="btn leve" data-a="tirar">Remover limite</button>` : '')}`,
        acoes: { campo: (e) => { F.valor = e.value; }, usar: (e) => { F.valor = paraCampo(+e.dataset.id); f.desenhar(); }, tirar: () => gravar(0), enviar: () => { const v = valorDe(F.valor); if (!(v > 0)) return aviso('Digite o limite', { erro: true }); gravar(v); } } });
    }
  }
};
