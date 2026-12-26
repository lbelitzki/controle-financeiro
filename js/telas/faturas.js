import { html, brl, hoje, somaMes, nomeMes, dataCurta, arred, novoId, MESES, pct, corOk, MESES_LONGOS, paraCampo, soMes } from '../util.js';
import { icone } from '../icones.js';
import { E } from '../estado.js';
import * as R from '../regras.js';
import { barras, colunas, medidor } from '../graficos.js';
import { comuns, mesNav, linhaLanc, vazio, secao, fichas, folha, pe, valorao, fazer, valorDe, din, bolinha, grande } from './pecas_lancar.js';

export const faturas = {
  titulo: 'Faturas',
  desenhar([id, ym]) {
    const B = E.B, cs = R.cartoes(B); if (!cs.length) return vazio('Nenhum cartão cadastrado.', html`<a class="btn" href="#/contas">Cadastrar cartão</a>`);
    const c = cs.find((x) => x.id === id) || cs.find((x) => x.id === E.ui.cartao) || cs[0]; ym = /^\d{4}-\d{2}$/.test(ym || '') ? ym : R.faturaAtual(B, c); faturas.atual = { c, ym };
    const f = R.fatura(B, c.id, ym), itens = [...f.itens].sort((a, b) => b.data.localeCompare(a.data)), parc = R.soma(f.itens.filter((l) => l.parcelas > 1)), prox = Array.from({ length: 6 }, (_, i) => somaMes(R.faturaAtual(B, c), i)), banco = R.bancoDaConta(B, c.id);
    const usado = R.faturasDoCartao(B, c.id).filter((x) => x.venc >= hoje()).reduce((s, x) => s + x.restante, 0);
    return html`${fichas('cartao', cs.map((x) => [x.id, x.nome, x.cor]), c.id)}${mesNav(ym)}
    <section class="fatura"><p class="h-rot">${bolinha(c.cor)}${[c.banco, c.titular].filter(Boolean).join(' · ')}<span class="etiqueta">${R.NOME_STATUS[f.status]}</span></p><p class="h-valor">${grande(f.total)}</p>
      <p class="f-datas">Fecha ${dataCurta(f.fech)} · vence ${dataCurta(f.venc)}</p>${f.pago > 0 && f.status !== 'paga' ? html`<p class="f-datas">Pago ${din(f.pago)}, falta ${din(f.restante)}</p>` : ''}${f.agendado ? html`<p class="f-datas">Pagamento marcado para ${dataCurta(f.agendado.data)}</p>` : ''}
      <div class="f-acoes">${f.restante > 0.004 ? html`<button type="button" class="btn ciano" data-a="pagarFatura" data-id="${c.id}|${ym}">Pagar fatura</button>` : ''}<button type="button" class="btn vidro" data-a="conferir">Conferir valor</button></div></section>
    ${c.limite > 0 || banco?.limite ? html`<div class="cartao"><p class="par"><span>Limite</span><b class="v">${brl(usado)} de ${brl(c.limite || banco.limite)}</b></p>${medidor(usado / (c.limite || banco.limite))}${banco ? html`<p class="nota">No banco: ${din(banco.saldo)} usados${banco.disponivel ? html`, ${din(banco.disponivel)} livres` : ''}</p>` : ''}</div>` : ''}
    ${f.itens.length ? secao('Para onde foi', html`<div class="cartao">${barras(R.porCategoria(f.itens).map((x) => { const k = R.categoria(B, x.nome); return { ...x, icone: k.icone, cor: corOk(k.cor) }; }))}${parc > 0.004 ? html`<p class="nota">${din(parc)} (${pct(parc, f.total)}%) são parcelas de compras anteriores.</p>` : ''}</div>`) : ''}
    ${secao('Lançamentos', itens.length ? html`<div class="grupo">${itens.map((l) => linhaLanc(l, { conta: false }))}</div>` : vazio('Nada nesta fatura.'))}
    ${f.pagamentos.length ? secao('Pagamentos', html`<div class="grupo">${f.pagamentos.map((l) => linhaLanc(l))}</div>`) : ''}
    ${secao('Próximas faturas', html`<div class="cartao">${colunas({ rotulos: prox.map((m) => MESES[+m.slice(5) - 1]), nomes: prox.map((m) => nomeMes(m, true)), series: [{ nome: 'Já lançado', cor: 'var(--gasto)', valores: prox.map((m) => R.fatura(B, c.id, m).total) }], altura: 130, vazio: 'Nada lançado nas próximas faturas.', desc: 'Total por fatura' })}</div>`)}`;
  },
  acoes: {
    mes: (el) => { const { c, ym } = faturas.atual; location.replace(`#/faturas/${c.id}/${somaMes(ym, +el.dataset.id)}`); },
    ficha: (el) => { E.ui.cartao = el.dataset.id; location.replace(`#/faturas/${el.dataset.id}`); },
    conferir: () => conferirFatura(faturas.atual)
  }
};
// "No banco está R$ X": mostra a diferença e, se quiser, lança para a fatura bater.
function conferirFatura({ c, ym }) {
  const f0 = R.fatura(E.B, c.id, ym), F = { valor: '' }, dif = () => arred(valorDe(F.valor) - f0.total);
  const f = folha({ titulo: `Conferir ${nomeMes(ym)}`, classe: 'pequena', corpo: () => html`<div class="folha-corpo">${valorao(F, `Total no app do ${c.banco || 'banco'}`)}<p class="par"><span>No app está</span><b class="v">${brl(f0.total)}</b></p><p class="dica" id="f-dif">${texto()}</p></div>${pe('Lançar a diferença')}`,
    acoes: { campo: (el) => { F.valor = el.value; f.el.querySelector('#f-dif').textContent = texto(); }, enviar: () => { const d = dif(); if (!F.valor || Math.abs(d) < 0.005) return f.fechar();
      const l = { id: novoId('l'), data: f0.fech < hoje() ? f0.fech : hoje(), tipo: 'despesa', descricao: `Ajuste da fatura ${MESES_LONGOS[+ym.slice(5) - 1]}`, categoria: 'Outros', valor: d, conta: c.id, fatura: ym, obs: `Diferença entre o app (${paraCampo(f0.total)}) e o banco (${F.valor})` };
      if (fazer('Fatura ajustada', { acao: 'salvar', itens: [l] })) f.fechar(); } } });
  function texto() { if (!F.valor) return 'Digite o total que o banco mostra.'; const d = dif(); return Math.abs(d) < 0.005 ? 'Está igual. Não precisa fazer nada.' : `${d > 0 ? 'Faltam' : 'Sobram'} ${brl(Math.abs(d))} no app. Antes de ajustar, veja se não falta lançar alguma compra.`; }
}

/* ---------------------------------------------------------- acertar saldo */
comuns.saldo = (el) => {
  const B = E.B, c = B.conta.get(el.dataset.id), s = R.saldoConta(B, c), b = R.bancoDaConta(B, c.id), F = { valor: '', modo: 'saldo' }, dif = () => arred(valorDe(F.valor) - s), mes = soMes(hoje().slice(0, 7));
  const f = folha({ titulo: c.nome, classe: 'pequena', corpo: () => html`<div class="folha-corpo"><p class="par"><span>Saldo no app</span><b class="v">${brl(s)}</b></p>${b ? html`<p class="par"><span>Saldo no banco</span><b class="v">${brl(b.saldo)}</b></p>` : ''}
      ${valorao(F, 'Quanto o banco mostra agora?')}<p class="dica" id="f-dif">${txt()}</p>
      <div class="campo"><span>Como acertar</span>${fichas('modo', [['saldo', 'Só o saldo'], ['ajuste', `Lançar em "Ajuste ${mes}"`]], F.modo, { rola: false })}<small>${F.modo === 'saldo' ? 'O saldo passa a bater e nenhum gasto é criado.' : 'A diferença entra como gasto (ou entrada) do mês.'}</small></div>
      <a class="linha solta" href="#/extrato" data-a="ver">${icone('lista')}<span class="meio"><b>Ver lançamentos desta conta</b></span>${icone('direita', 'seta')}</a></div>${pe('Acertar')}`,
    acoes: { campo: (e) => { F.valor = e.value; f.el.querySelector('#f-dif').textContent = txt(); }, ficha: (e) => { F.modo = e.dataset.id; f.desenhar(); }, ver: async () => { const x = await import('./extrato.js'); x.filtrar({ conta: c.id }); f.fechar(); if (location.hash === '#/extrato') comuns.redesenhar(); else location.hash = '#/extrato'; },
      enviar: () => { const d = dif(); if (F.valor === '' || Math.abs(d) < 0.005) return f.fechar();
        if (F.modo === 'saldo') { if (fazer('Saldo acertado', { acao: 'salvarContas', itens: [{ id: c.id, saldo_inicial: arred(c.saldo_inicial + d) }] })) f.fechar(); return; }
        const id = ('aj_' + c.id).slice(0, 32) + '_' + hoje().slice(0, 7).replace('-', ''), l = d < 0 && B.porId.get(id); // o mesmo "Ajuste <mês>" que os bancos usam
        const novo = l ? { id, valor: arred(l.valor - d), data: hoje(), obs: `${l.obs}, diferença ${paraCampo(-d)}`.slice(0, 490) } : { id: d < 0 ? id : novoId('l'), data: hoje(), tipo: d < 0 ? 'despesa' : 'entrada', descricao: 'Ajuste ' + mes, categoria: 'Outros', valor: Math.abs(d), conta: c.id, obs: 'Diferença para bater com o banco' };
        if (fazer('Diferença lançada', { acao: 'salvar', itens: [novo] })) f.fechar();
      } } });
  function txt() { if (F.valor === '') return ''; const d = dif(); return Math.abs(d) < 0.005 ? 'Está igual ao banco.' : `Diferença de ${brl(d, true)}.`; }
};
