import { assert, assertEquals, assertAlmostEquals } from './afirmar.js';
import * as U from '../js/util.js';
import * as R from '../js/regras.js';
import * as V from '../js/veiculos.js';

const h = U.hoje(), dia = (n) => U.somaDias(h, n);
const contas = [{ id: 'cc', nome: 'Conta', tipo: 'conta' }, { id: 'ct', nome: 'Cartão', tipo: 'cartao', fechamento: 8, vencimento: 14 }];
const abast = (id, d, km, litros, preco, e = {}) => ({ id, veiculo: 'v', data: dia(d), tipo: 'abastecimento', km, litros, preco_litro: preco, valor: U.arred(litros * preco), tanque_cheio: 'sim', combustivel: 'Gasolina comum', bandeira: 'Shell', ...e });
const base = (registros, mais = {}) => R.montar({ contas, categorias: [], veiculos: [{ id: 'v', nome: 'Carro', tipo: 'carro', km_inicial: 1000 }], registros, ...mais });
const v = (B) => B.veiculos[0];

Deno.test('consumo de tanque a tanque, com parcial no meio', () => {
  const B = base([abast('a', -60, 10000, 40, 6), abast('b', -40, 10250, 20, 6, { tanque_cheio: 'não' }), abast('c', -30, 10500, 30, 6, { bandeira: 'Ipiranga' }), abast('d', -10, 11000, 50, 5)]);
  const t = V.tanques(B, 'v'), r = V.resumo(B, v(B));
  assertEquals([t.length, t[0].km, t[0].litros, t[0].kml, t[1].kml], [2, 500, 50, 10, 10]);
  assertAlmostEquals(r.kml, 10); assertEquals([r.kmAno, r.ultimo.id], [1000, 'd']);
  assertAlmostEquals(r.custoKm, (120 + 180 + 250) / 1000); // o primeiro tanque não conta: foi gasto antes
  assertEquals(r.porBandeira.map((x) => [x.nome, x.n, U.arred(x.kml), x.tanques]), [['Shell', 3, 10, 1], ['Ipiranga', 1, 10, 1]]);
});
Deno.test('abastecimento esquecido não estraga a média', () => {
  const B = base([1, 2, 3, 4, 5].map((i) => abast('a' + i, -100 + i * 10, i === 5 ? 13500 : 10000 + i * 400, 40, 6)));
  const t = V.tanques(B, 'v'); assertEquals([t.length, t.filter((x) => x.fora).length], [4, 1]); assertAlmostEquals(V.resumo(B, v(B)).kml, 10);
});
Deno.test('hodômetro estimado pelo ritmo', () => {
  const o = V.odometro(base([abast('a', -40, 10000, 40, 6), abast('b', -10, 10900, 40, 6)]), { id: 'v', km_inicial: 0 });
  assertEquals([o.km, o.ritmo, o.estimado], [10900, 30, 11200]);
});
Deno.test('litros, preço e total: dois dão o terceiro', () => {
  assertEquals(V.completarLitros({ litros: 0, preco: 6, total: 150 }).litros, 25);
  assertEquals(V.completarLitros({ litros: 25, preco: 0, total: 150 }).preco, 6);
  assertEquals(V.completarLitros({ litros: 25, preco: 6, total: 0 }).total, 150);
  const x = V.completarLitros({ litros: 25, preco: 5, total: 150 }, ['litros', 'total', 'preco']); assertEquals([x.litros, x.calculado], [30, 'litros']);
  assertEquals(V.completarLitros({ litros: 25, preco: 0, total: 0 }).calculado, '');
});
Deno.test('histórico junta registro e gasto sem contar duas vezes, e parcelas viram uma compra só', () => {
  const l = (id, e) => ({ id, data: dia(-5), tipo: 'despesa', valor: 100, conta: 'ct', categoria: 'Veículo', descricao: 'Pneus', veiculo: 'v', ...e });
  const B = base([{ id: 'r', veiculo: 'v', data: dia(-5), tipo: 'pneu', valor: 300, km: 5000, lancamento: 'p1' }], { lancamentos: [1, 2, 3].map((i) => l('p' + i, { parcela: i, parcelas: 3, grupo: 'g' })).concat([1, 2].map((i) => l('q' + i, { parcela: i, parcelas: 2, grupo: 'h', descricao: 'Capacete' })), l('c', { conta: 'cc', categoria: 'Combustível', descricao: 'Posto Shell', valor: 80 }), l('f', { conta: 'cc', data: dia(5) }), l('s', { veiculo: '', categoria: 'Combustível' })) });
  const H = V.historico(B, 'v');
  assertEquals(H.map((i) => [i.id, i.tipo, i.valor]).sort(), [['c', 'abastecimento', 80], ['q1', 'acessorio', 200], ['r', 'pneu', 300]]);
  assertEquals(V.resumo(B, v(B)).ano, 580); assertEquals(V.semVeiculo(B).map((x) => x.id), ['s']);
  assertEquals(V.postos(B).map((p) => [p.nome, p.bandeira]), [['Posto Shell', 'Shell'], ['Pneus', '']].slice(0, V.postos(B).length));
});
Deno.test('revisões: por km, por tempo, feita no registro e lembrete avulso', () => {
  const plano = (id, nome, km, meses, bk, bd) => ({ id, veiculo: 'v', nome, cada_km: km, cada_meses: meses, base_km: bk, base_data: bd });
  const B = base([abast('a', -40, 19000, 40, 6), abast('b', 0, 20000, 40, 6), { id: 'o', veiculo: 'v', data: dia(-200), tipo: 'manutencao', km: 12000, servicos: 'Óleo do motor, Filtro de ar', valor: 200 }, { id: 'p', veiculo: 'v', data: dia(-90), tipo: 'manutencao', km: 18000, servicos: 'Palhetas', proxima_km: 21000, valor: 50 }],
    { revisoes: [plano('1', 'Óleo do motor', 10000, 0, 2000, dia(-900)), plano('2', 'Filtro de ar', 7000, 0, 0, ''), plano('3', 'Bateria', 0, 36, 0, dia(-20)), plano('4', 'Velas', 40000, 0, 0, '')] });
  const r = Object.fromEntries(V.revisoes(B, v(B)).map((x) => [x.nome, x]));
  assertEquals([r['Óleo do motor'].limKm, r['Óleo do motor'].situacao, r['Filtro de ar'].situacao, r['Bateria'].situacao, r['Velas'].situacao, r['Palhetas'].situacao, r['Palhetas'].faltaKm], [22000, 'ok', 'vencida', 'ok', 'sem_base', 'ok', 1000]);
  assertEquals(V.revisoes(B, v(B))[0].nome, 'Filtro de ar'); assert(r['Óleo do motor'].previsao > h); assertEquals(V.alertasVeiculos(B).length, 1);
});
Deno.test('etanol ou gasolina pelo consumo do próprio carro', () => {
  const B = base([abast('a', -60, 1000, 40, 6), abast('b', -50, 1400, 40, 4, { combustivel: 'Etanol' }), abast('c', -40, 1700, 40, 6), abast('d', -30, 2100, 40, 6)]);
  assertEquals(V.proporcaoEtanol(B, v(B)), { valor: 0.75, minha: true }); assertEquals(V.proporcaoEtanol(base([]), { id: 'v' }), { valor: 0.7, minha: false });
});
Deno.test('CSV não deixa texto virar fórmula', () => {
  const c = V.csv(base([{ id: 'x', veiculo: 'v', data: h, tipo: 'outro', descricao: '=SOMA(1;2)"', valor: 10.5 }]), { id: 'v' });
  assert(c.includes(`"'=SOMA(1;2)"""`) && c.includes(';10,5;'), c);
});
Deno.test('gastos sem veículo: a placa e os gastos iguais marcam o resto sozinhos', () => {
  const l = (id, descricao, categoria, e) => ({ id, data: dia(-5), tipo: 'despesa', valor: 10, conta: 'cc', categoria, descricao, veiculo: '', ...e });
  const lancamentos = [l('p1', 'Pedágio ABC1D23 BR277 P6', 'Transporte'), l('p2', 'Pedágio abc-1d23 BR369', 'Transporte'), l('s1', 'Seguradora (seguro auto)', 'Seguros'), l('s2', 'Seguradora (seguro auto)', 'Seguros', { data: dia(-35) }),
    l('c1', 'Posto X', 'Combustível'), l('c2', 'Posto X', 'Combustível'), l('m', 'Mercado DEZ2026', 'Mercado'), l('t', 'Tag ABC1D23', 'Outros')];
  const B = base([], { lancamentos }), ls = V.semVeiculo(B), id = (x) => ls.find((y) => y.id === x), nomes = (x) => x.map((y) => y.id).sort();
  assertEquals(nomes(ls), ['c1', 'c2', 'p1', 'p2', 's1', 's2', 't']); // a tag entra pela placa; "DEZ2026" não é placa
  assertEquals([nomes(V.iguais(ls, id('p1'))), nomes(V.iguais(ls, id('s1'))), nomes(V.iguais(ls, id('c1')))], [['p2', 't'], ['s2'], []]);
  assertEquals([V.placasSoltas(B), V.pelaPlaca(B, ls), nomes(V.daPlaca(B, 'ABC1D23'))], [['ABC1D23'], {}, ['p1', 'p2', 't']]);
  const C = R.montar({ contas, categorias: [], veiculos: [{ id: 'v', nome: 'Carro', tipo: 'carro', placa: 'ABC-1D23' }, { id: 'w', nome: 'Vendido', tipo: 'moto', placa: 'XYZ9K87', ativo: 'não' }], registros: [], lancamentos: [...lancamentos, l('z', 'Pedágio XYZ9K87', 'Transporte')] });
  assertEquals([V.placasSoltas(C), V.pelaPlaca(C, V.semVeiculo(C))], [[], { p1: 'v', p2: 'v', t: 'v' }]); // veículo arquivado não é marcado sozinho
});
