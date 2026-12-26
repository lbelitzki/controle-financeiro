import { assert, assertEquals, assertAlmostEquals } from './afirmar.js';
import * as U from '../js/util.js';
import * as R from '../js/regras.js';

const contas = [
  { id: 'cc', nome: 'Conta', tipo: 'conta', titular: 'Ana', saldo_inicial: 1000, data_saldo: '2026-11-30' }, { id: 'cc2', nome: 'Outra', tipo: 'conta', saldo_inicial: '500,50', data_saldo: '' },
  { id: 'fim', nome: 'Fecha 31', tipo: 'cartao', fechamento: 31, vencimento: 7 }, { id: 'meio', nome: 'Fecha 8', tipo: 'cartao', fechamento: 8, vencimento: 14 }, { id: 'vinte', nome: 'Fecha 27', tipo: 'cartao', fechamento: 27, vencimento: 13 }];
const base = (lancamentos, mais = {}) => R.montar({ contas, categorias: [{ nome: 'Mercado', tipo: 'despesa', limite: 100 }], lancamentos, ...mais });
const h = U.hoje(), M = U.mesAtual(), l = (id, data, tipo, valor, e = {}) => ({ id, data, tipo, valor, conta: 'cc', descricao: id, categoria: 'Mercado', ...e });

Deno.test('datas: viradas de mês e ano', () => {
  assertEquals([U.somaMes('2026-12', 1), U.somaMes('2026-01', -1), U.somaMesData('2027-01-31', 1), U.somaMesData('2028-01-31', 1), U.somaDias('2026-12-31', 1), U.diasEntre('2026-12-25', '2027-01-01')], ['2027-01', '2025-12', '2027-02-28', '2028-02-29', '2027-01-01', 7]);
  assertEquals([U.dataOk('2026-02-29'), U.dataOk('2028-02-29'), U.dataOk('')], [false, true, false]);
});
Deno.test('valores digitados', () => {
  assertEquals(['1.234,56', 'R$ 50', '1.500', '12.5', '0,99', '1234', '-3,5'].map(U.lerValor), [1234.56, 50, 1500, 12.5, 0.99, 1234, -3.5]);
  assertEquals([[1226.68], [50], [65654, 0], [6.099, 3], [''], [-1500.5]].map((a) => U.paraCampo(...a)), ['1.226,68', '50,00', '65.654', '6,099', '', '-1.500,50']); // o que o campo mostra é lido de volta igual
  assertEquals([1226.68, 65654, 1234567.8].map((v) => U.lerValor(U.paraCampo(v))), [1226.68, 65654, 1234567.8]); assertEquals(U.lerValor(U.paraCampo(65654, 0)), 65654);
  assert(isNaN(U.lerValor('abc')) && isNaN(U.lerValor('')) && isNaN(U.lerValor('1-2')));
});
Deno.test('html escapa tudo que vem de fora', () => {
  const x = '"><img src=x onerror=alert(1)>\'';
  assertEquals(String(U.html`<a title="${x}">${[x, U.html`<b>${'&'}</b>`, null, false, 0]}</a>`), '<a title="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;&#39;">&quot;&gt;&lt;img src=x onerror=alert(1)&gt;&#39;<b>&amp;</b>0</a>');
  assertEquals(U.corOk('red;background:url(x)'), '#7A8B96');
});
Deno.test('em qual fatura cai a compra', () => {
  const c = Object.fromEntries(contas.map((x) => [x.id, x]));
  assertEquals(['2026-12-31', '2026-11-30', '2027-02-28'].map((d) => R.faturaDaCompra(c.fim, d)), ['2027-01', '2026-12', '2027-03']);
  assertEquals(['2026-12-08', '2026-12-09'].map((d) => R.faturaDaCompra(c.meio, d)), ['2026-12', '2027-01']);
  assertEquals(['2026-11-27', '2026-11-28', '2026-12-28'].map((d) => R.faturaDaCompra(c.vinte, d)), ['2026-12', '2027-01', '2027-02']);
  assertEquals([R.datasDaFatura(c.fim, '2027-03'), R.datasDaFatura(c.meio, '2027-01')], [{ venc: '2027-03-07', fech: '2027-02-28' }, { venc: '2027-01-14', fech: '2027-01-08' }]);
});
Deno.test('saldo: futuro, pendente, cartão, plano e transferência', () => {
  const o = U.somaDias(h, -1), f = U.somaDias(h, 1), B = base([l('a', o, 'despesa', 100), l('b', o, 'entrada', 50), l('c', f, 'despesa', 999), l('d', o, 'despesa', 30, { situacao: 'pendente' }), l('e', o, 'despesa', 70, { conta: 'meio' }), l('f', o, 'plano', 5000), l('g', o, 'transferencia', 200, { destino: 'cc2' }), l('i', '2026-11-30', 'despesa', 12)]);
  assertAlmostEquals(R.saldoConta(B, B.conta.get('cc')), 750); assertAlmostEquals(R.saldoConta(B, B.conta.get('cc2')), 700.5); assertAlmostEquals(R.saldoTotal(B), 1450.5);
  assertAlmostEquals(R.saldoEm(B, B.conta.get('cc'), '2026-11-29'), 1012);
});
Deno.test('fatura: parcial, paga e a pagar do mês com atrasados', () => {
  const ant = U.somaMes(M, -1), B = base([l('a', ant + '-01', 'despesa', 300, { conta: 'fim', fatura: ant }), l('p', ant + '-07', 'pagamento', 100, { destino: 'fim', fatura: ant }), l('b', ant + '-01', 'despesa', 80, { conta: 'meio', fatura: ant }), l('q', ant + '-07', 'pagamento', 80, { destino: 'meio', fatura: ant }), l('z', ant + '-10', 'despesa', 40, { situacao: 'pendente' }), l('n', U.somaMes(M, 1) + '-05', 'despesa', 25)]);
  assertEquals([R.fatura(B, 'fim', ant).status, R.fatura(B, 'fim', ant).restante, R.fatura(B, 'meio', ant).status], ['vencida', 200, 'paga']);
  assertEquals([R.aPagar(B, M).total, R.aPagar(B, U.somaMes(M, 1)).total], [240, 25]);
  assert(R.agenda(B).filter((x) => x.atrasado).length === 2);
});
Deno.test('compromissos: contas fixas, dívidas e compras parceladas separadas', () => {
  const ls = []; for (let i = 1; i <= 4; i++) { const d = U.somaMes(M, i) + '-10'; ls.push(l('f' + i, d, 'despesa', 90, { grupo: 'gf', repete: 'mensal' }), l('e' + i, d, 'despesa', 500, { grupo: 'ge', parcela: 6 + i, parcelas: 10, categoria: 'Financiamentos' }), l('t' + i, d, 'despesa', 20, { grupo: 'gt', parcela: i, parcelas: 4 })); }
  const C = R.compromissos(base(ls));
  assertEquals([C.fixas.length, C.fixasMes, C.dividas[0].faltam, C.dividas[0].resta, C.dividas[0].fim, C.compras[0].resta, C.resta], [1, 90, 4, 2000, U.somaMes(M, 4), 80, 2080]);
});
Deno.test('conta fixa renovada: a próxima é a mais perto, mesmo sem número de parcela', () => {
  const ls = []; for (let i = -2; i <= 6; i++) ls.push(l('f' + (i + 2), U.somaMes(M, i) + '-28', 'despesa', 90, { grupo: 'gf', repete: 'mensal', ...(i < 3 ? { parcela: i + 3, parcelas: 5 } : {}) }));
  const C = R.compromissos(base(ls.reverse())), prox = U.somaMes(M, 0) + '-28' > h ? U.somaMes(M, 0) : U.somaMes(M, 1); assertEquals(C.fixas[0].prox.data, prox + '-28');
});
Deno.test('o que falta pagar no mês: faturas e contas na mesma lista, por data', () => {
  const p = U.somaMes(M, 1), B = base([l('a', M + '-02', 'despesa', 300, { conta: 'fim', fatura: p }), l('b', p + '-05', 'despesa', 80), l('c', p + '-20', 'despesa', 10), l('d', U.somaMes(M, 2) + '-01', 'despesa', 9)]);
  assertEquals(R.itensAPagar(B, p).map((i) => [i.tipo, i.data.slice(8), i.valor]), [['conta', '05', 80], ['fatura', '07', 300], ['conta', '20', 10]]);
});
Deno.test('orçamento do mês e sugestões pelo histórico', () => {
  const B = base([l('Mercado Bom', h, 'despesa', 60), l('x2', h, 'despesa', 60), { ...l('m3', h, 'despesa', 5), descricao: 'Mercado Bom' }]);
  assertEquals([R.orcamentos(B)[0].v, R.orcamentos(B)[0].falta], [125, -25]);
  assertEquals(R.sugestoes(B, 'merc').map((x) => x.descricao), ['Mercado Bom']);
});
Deno.test('pagamento marcado para depois não conta como pago ainda', () => {
  const B = base([l('a', U.somaDias(h, -3), 'despesa', 300, { conta: 'fim', fatura: M }), l('p', U.somaDias(h, 2), 'pagamento', 300, { destino: 'fim', fatura: M })]), f = R.fatura(B, 'fim', M);
  assertEquals([f.pago, f.restante, f.agendado.id], [0, 300, 'p']);
});
Deno.test('avisos: conta que não cobre o que vai sair, atraso e semana', async () => {
  const S = await import('../js/resumo.js');
  const B = R.montar({ api: 3, automacao: { ligada: true, backup: h }, contas: [{ id: 'cc', nome: 'Conta', tipo: 'conta', saldo_inicial: 100 }, { id: 'ct', nome: 'Cartão', tipo: 'cartao', fechamento: 31, vencimento: 7, conta_pagamento: 'cc' }],
    lancamentos: [l('x', U.somaDias(h, 3), 'despesa', 80), l('y', U.somaDias(h, 5), 'despesa', 50), l('z', U.somaDias(h, -4), 'despesa', 10, { situacao: 'pendente' }), l('g', h, 'despesa', 0.5, { categoria: 'Mercado' })] });
  const c = S.cobertura(B)[0]; assertEquals([c.falta, c.quebra.l.id, c.sai], [40.5, 'y', 140]);
  const p = S.pendencias({ B, falhas: [], ui: {}, cfg: {} }).map((x) => x.titulo); assertEquals([p.length, /atrasada/.test(p[0]), /Faltam R\$ 40,50/.test(p[1])], [2, true, true]);
  assertEquals([S.semana(B).total, S.semana(B).dias.length], [10.5, 7]);
});
