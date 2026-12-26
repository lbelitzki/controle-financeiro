// O app calcula na hora o que a planilha vai gravar depois. Aqui os dois rodam juntos e precisam chegar no mesmo resultado.
import { assert, assertEquals } from './afirmar.js';
import { criarGoogle, planilhaAntiga } from './google_falso.js';
import { criarPluggy } from './pluggy_falso.js';
import { aplicar, diferenca, inverso } from '../js/fila.js';
import * as N from '../js/novos.js';
import * as I from '../js/importar.js';
import { montar, saldoConta } from '../js/regras.js';

const CODIGO = Deno.readTextFileSync(new URL('../apps-script/Code.gs', import.meta.url)), T = 'token-antigo-de-teste';
const lanc = (id, data, tipo, descricao, valor, e = {}) => ({ id, data, tipo, descricao, valor, categoria: 'Outros', conta: 'corrente', ...e });
const MAPA = { 'pc-azul': 'corrente', 'pc-verde': 'corrente2', 'pc-cartao': 'cartao' };
function iniciar(lancamentos = [], modos = {}) {
  const p = criarPluggy(), g = criarGoogle({ pluggy: p.responder });
  planilhaAntiga(g, { lancamentos }); g.rodar(CODIGO, 'preparar');
  g.ok = (c) => { const r = g.post(CODIGO, { token: T, enxuto: true, ...c }); assert(r.ok, r.erro); return r; };
  g.rodar(CODIGO, 'salvarAcessoPluggy', { nome: 'Ana', id: p.id, secret: p.secret, itens: Object.keys(p.itens)[0] });
  g.ok({ acao: 'salvarBancos', itens: Object.entries(MAPA).map(([id, conta]) => ({ id, conta, desde: '2026-12-01', modo: modos[id] || 'perguntar' })) });
  return { p, g };
}
// compara o que o app mostraria com o que a planilha devolve depois de gravar
const LISTAS = ['contas', 'categorias', 'lancamentos', 'veiculos', 'registros', 'revisoes', 'bancos', 'novos', 'regras'], IGNORA = ['criado_em', 'atualizado_em', 'autor'];
const limpa = (d) => { const s = { ajustes: Object.fromEntries(Object.entries(d.ajustes || {}).filter(([, v]) => v !== '')) }; LISTAS.forEach((n) => { s[n] = (d[n] || []).map((o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== '' && !IGNORA.includes(k)).map(([k, v]) => [k, String(v)]).sort())).sort((a, b) => String(a.id || a.nome + a.tipo).localeCompare(String(b.id || b.nome + b.tipo))); }); return s; };
function conferir(g, ops) {
  const antes = g.ok({ acao: 'ler' }).dados, previsto = aplicar(antes, ops), r = g.ok({ acao: 'lote', ops });
  assertEquals(r.resultados.map((x) => x.erro || 'ok'), ops.map(() => 'ok'));
  assertEquals(limpa(previsto), limpa(r.dados));
  return montar(r.dados);
}

Deno.test('a tela mostra o mesmo que a planilha grava', () => {
  const { g } = iniciar([lanc('a', '2026-12-01', 'despesa', 'Mercado', 50, { categoria: 'Mercado' }), lanc('b', '2026-12-02', 'entrada', 'Venda', 80, { categoria: 'Outros' }), lanc('c', '2026-12-03', 'despesa', 'X', 5)]);
  conferir(g, [
    { acao: 'salvar', itens: [{ id: 'a', valor: 55.5, obs: 'mudou' }, lanc('n1', '2026-12-10', 'despesa', '=nova', 10, { parcela: 1, parcelas: 2, grupo: 'g', conta: 'cartao', fatura: '2027-01' })] },
    { acao: 'salvar', itens: [{ id: 'n1', situacao: 'pendente' }] }, { acao: 'excluir', ids: ['c', 'nao-existe'] },
    { acao: 'salvarVeiculos', itens: [{ id: 'v1', nome: 'Carro', tipo: 'carro', placa: 'ABC1D23' }, { id: 'v2', nome: 'Moto', tipo: 'moto' }] },
    { acao: 'salvarRegistros', itens: [{ id: 'r1', veiculo: 'v1', data: '2026-12-10', tipo: 'abastecimento', km: 100, litros: 30.5, valor: 180, tanque_cheio: 'sim' }] },
    { acao: 'salvarRevisoes', itens: [{ id: 'p1', veiculo: 'v2', nome: 'Óleo do motor', cada_km: 5000 }, { id: 'p2', veiculo: 'v1', nome: 'Velas', cada_km: 5000 }] },
    { acao: 'excluirVeiculos', ids: ['v2'] }, { acao: 'salvarAjustes', itens: { lembrete_dias: '3' } },
    { acao: 'salvarCategoria', item: { nome: 'Supermercado', tipo: 'despesa', cor: '#112233', icone: '🛒', limite: 900 }, antes: { nome: 'Mercado' } }, { acao: 'removerCategoria', nome: 'Tarifas', tipo: 'despesa' },
    { acao: 'salvarCategoria', item: { nome: 'Vendas', tipo: 'entrada', cor: '#112233', icone: '💰' }, antes: { nome: 'Outros' } },
    { acao: 'salvarRegras', itens: [{ id: 'x1', contem: 'padaria', acao: 'lancar', categoria: 'Supermercado' }] }, { acao: 'salvarContas', itens: [{ id: 'corrente', limite: 300 }] }
  ]);
});

Deno.test('confirmar no app grava o mesmo que a planilha gravaria sozinha', () => {
  const inicial = [lanc('luz', '2026-12-15', 'despesa', 'Conta de luz', 200, { categoria: 'Casa', parcela: 1, parcelas: 12, grupo: 'gl', obs: 'Recorrente mensal' }), lanc('f1', '2026-11-10', 'despesa', 'Loja', 400, { conta: 'cartao', fatura: '2026-12' })];
  const encher = (p) => {
    p.tx('pc-azul', '2026-12-16', 'DEBITO AUTOMATICO|LUZ ENERGIA CONTA DE LUZ', 231.17); p.tx('pc-azul', '2026-12-10', 'CARTAO DEBITO|MERCADO BOM - BR', 60.3, { category: 'Groceries' });
    p.tx('pc-azul', '2026-12-07', 'PAGAMENTO FATURA CARTAO', 400); p.tx('pc-azul', '2026-12-12', 'PAGAMENTO PIX|***.111.222-** BETO', 300); p.tx('pc-verde', '2026-12-12', 'Transferência Recebida|ANA', -300);
    p.tx('pc-cartao', '2026-12-05', 'Tenis Loja', 100, { creditCardMetadata: { installmentNumber: 1, totalInstallments: 3 }, category: 'Shopping' }); p.tx('pc-cartao', '2026-12-06', 'ESTORNO UBER', -25, { category: 'Transport' });
    p.tx('pc-azul', '2026-12-05', 'TRANSFERENCIA CONTA SALARIO|ANA', -4000, { category: 'Income' });
  };
  const auto = iniciar(inicial, Object.fromEntries(Object.keys(MAPA).map((k) => [k, 'automatico']))), mao = iniciar(inicial);
  encher(auto.p); encher(mao.p);
  const dA = auto.g.ok({ acao: 'buscarBancos' }).dados; mao.g.ok({ acao: 'buscarBancos' });
  let B = montar(mao.g.ok({ acao: 'ler' }).dados); const lista = N.novosParaConferir(B);
  assert(lista.length === 7, String(lista.length)); // a transferência entre contas chega dos dois lados, mas aparece uma vez
  lista.forEach((n0) => { const n = B.novos.find((x) => x.id === n0.id); if (n.situacao === 'novo') B = conferir(mao.g, N.lancarNovo(B, n).ops); });
  assertEquals(N.novosParaConferir(B).length, 0);
  const resumo = (b) => b.lanc.map((l) => [l.data, l.tipo, l.descricao, l.categoria, l.valor, l.conta, l.destino, l.parcela, l.parcelas, l.fatura, !!l.banco_id].join('|')).sort(), A = montar(dA);
  const doApp = resumo(B).filter((x) => !/Conta de luz/.test(x) || /\|231.17\|/.test(x)), sozinho = resumo(A).filter((x) => !/Conta de luz/.test(x) || /\|231.17\|/.test(x));
  assertEquals(doApp, sozinho); assert(doApp.length > 9);
  for (const c of ['corrente', 'corrente2']) assertEquals(Math.round(saldoConta(A, A.conta.get(c)) * 100), Math.round(saldoConta(B, B.conta.get(c)) * 100));
});

Deno.test('ajuste do mês, ligar ao que já existe, ignorar, desfazer e regra', () => {
  const { g, p } = iniciar([lanc('q', '2026-12-09', 'despesa', 'Conserto do portão', 151, { situacao: 'pendente' })]);
  p.tx('pc-azul', '2026-12-10', 'PAGAMENTO PIX|***.235.189-** JOAO DA SILVA', 20); p.tx('pc-azul', '2026-12-11', 'PAGAMENTO PIX|***.235.189-** JOAO DA SILVA', 30.5); p.tx('pc-azul', '2026-12-11', 'CARTAO DEBITO|SERRALHERIA X - BR', 150);
  g.ok({ acao: 'buscarBancos' });
  let B = montar(g.ok({ acao: 'ler' }).dados); const [a, b, c] = N.novosParaConferir(B).sort((x, y) => x.valor - y.valor);
  B = conferir(g, N.ajusteDoMes(B, a).ops); const r = N.ajusteDoMes(B, b); B = conferir(g, r.ops);
  assertEquals([B.porId.get(r.id).valor, B.porId.get(r.id).descricao, r.id], [50.5, 'Ajuste dezembro', 'aj_corrente_202612']);
  assertEquals(N.parecidosNoApp(B, c).map((l) => l.id), ['q']); B = conferir(g, N.ligarNovo(c, B.porId.get('q')).ops); assertEquals(B.porId.get('q').situacao, '');
  assertEquals(N.trecho(a.descricao), 'JOAO DA SILVA');
  B = conferir(g, [{ acao: 'salvarRegras', itens: [N.regraDe(a, { titulo: 'Diarista', categoria: 'Casa' })] }]);
  p.tx('pc-azul', '2026-12-20', 'PAGAMENTO PIX|***.235.189-** JOAO DA SILVA', 99); B = montar(g.ok({ acao: 'buscarBancos' }).dados);
  const n = N.novosParaConferir(B)[0]; assertEquals([n.titulo, n.categoria, n.motivo, n.confianca, N.casaRegra(B.regras[0], n), N.ehSeguro(B, n)], ['Diarista', 'Casa', 'regra', 3, true, true]);
  B = conferir(g, N.ignorarNovo(n).ops); assertEquals(N.novosParaConferir(B).length, 0);
  B = conferir(g, N.voltarNovo(B.novos.find((x) => x.id === n.id)).ops); assertEquals(N.novosParaConferir(B).length, 1);
});

// faz, desfaz e confere que tudo voltou ao que era, no app e na planilha
function vaiEVolta(g, ops) {
  const antes = g.ok({ acao: 'ler' }).dados, volta = inverso(antes, ops); conferir(g, ops); conferir(g, volta);
  assertEquals(limpa(g.ok({ acao: 'ler' }).dados), limpa(antes));
}
Deno.test('o Desfazer volta tudo ao que era', () => {
  const { g, p } = iniciar([lanc('a', '2026-12-01', 'despesa', 'Compra', 50, { categoria: 'Mercado', obs: 'nota' }), lanc('c', '2026-12-03', 'despesa', 'X', 5, { situacao: 'pendente' }), lanc('luz', '2026-12-15', 'despesa', 'Conta de luz', 200, { categoria: 'Casa', grupo: 'gl', parcela: 1, parcelas: 12 })]);
  g.ok({ acao: 'salvarVeiculos', itens: [{ id: 'v1', nome: 'Carro', tipo: 'carro' }, { id: 'v2', nome: 'Moto', tipo: 'moto' }] }); g.ok({ acao: 'salvarRevisoes', itens: [{ id: 'p1', veiculo: 'v2', nome: 'Óleo', cada_km: 3000 }] });
  g.ok({ acao: 'salvarRegistros', itens: [{ id: 'r1', veiculo: 'v1', data: '2026-12-10', tipo: 'oleo', km: 100, valor: 80, obs: 'x' }] }); g.ok({ acao: 'salvarRegras', itens: [{ id: 'x1', contem: 'padaria', acao: 'lancar', categoria: 'Mercado' }] });
  vaiEVolta(g, [{ acao: 'salvar', itens: [{ id: 'a', valor: 99, obs: '' }, lanc('novo', '2026-12-20', 'despesa', 'Novo', 7)] }]); vaiEVolta(g, [{ acao: 'excluir', ids: ['a', 'c'] }]);
  vaiEVolta(g, [{ acao: 'salvar', itens: [{ id: 'c', situacao: '', data: '2026-12-09' }] }, { acao: 'salvar', itens: [{ id: 'c', valor: 6 }] }]);
  vaiEVolta(g, [{ acao: 'salvarRegistros', itens: [{ id: 'r1', km: 120 }, { id: 'r2', veiculo: 'v1', data: '2026-12-11', tipo: 'lavagem', valor: 40 }] }]); vaiEVolta(g, [{ acao: 'excluirRegistros', ids: ['r1'] }]); vaiEVolta(g, [{ acao: 'excluirVeiculos', ids: ['v2'] }]);
  vaiEVolta(g, [{ acao: 'excluirRegras', ids: ['x1'] }]); vaiEVolta(g, [{ acao: 'excluirRevisoes', ids: ['p1'] }]); vaiEVolta(g, [{ acao: 'salvarContas', itens: [{ id: 'corrente', nome: 'Outra', saldo_inicial: 1 }] }]);
  vaiEVolta(g, [{ acao: 'salvarAjustes', itens: { lembrete_dias: '5' } }]); vaiEVolta(g, [{ acao: 'salvarCategoria', item: { nome: 'Feira', tipo: 'despesa', cor: '#112233', icone: '🥬', limite: 300 }, antes: { nome: 'Mercado' } }]);
  vaiEVolta(g, [{ acao: 'removerCategoria', nome: 'Tarifas', tipo: 'despesa' }]); vaiEVolta(g, [{ acao: 'salvarCategoria', item: { nome: 'Pets', tipo: 'despesa', cor: '#112233', icone: '🐶' } }]);
  p.tx('pc-azul', '2026-12-10', 'CARTAO DEBITO|MERCADO BOM - BR', 60.3, { category: 'Groceries' }); p.tx('pc-azul', '2026-12-16', 'DEBITO AUTOMATICO|LUZ ENERGIA CONTA DE LUZ', 231.17); p.tx('pc-azul', '2026-12-12', 'PAGAMENTO PIX|BETO', 300); p.tx('pc-verde', '2026-12-12', 'Transferência Recebida|ANA', -300);
  g.ok({ acao: 'buscarBancos' }); const B = () => montar(g.ok({ acao: 'ler' }).dados), ns = N.novosParaConferir(B()); assertEquals(ns.length, 3);
  ns.forEach((n) => vaiEVolta(g, N.lancarNovo(B(), n).ops)); vaiEVolta(g, N.lancarVarios(B(), ns)); vaiEVolta(g, N.ajusteDoMes(B(), ns.find((n) => n.valor === 60.3)).ops); vaiEVolta(g, N.ignorarNovo(ns[0]).ops);
  const r = N.lancarNovo(B(), ns.find((n) => n.valor === 60.3)); conferir(g, r.ops); // excluir um lançamento que veio do banco e voltar atrás
  vaiEVolta(g, [{ acao: 'excluir', ids: [r.id] }, { acao: 'resolverNovos', itens: [{ id: ns.find((n) => n.valor === 60.3).id, situacao: 'ignorado', lancamento: '' }] }]);
});

Deno.test('confirmar vários de uma vez dá o mesmo que um por um', () => {
  const montarCaso = () => { const c = iniciar(); for (let i = 1; i <= 9; i++) c.p.tx('pc-azul', `2026-12-0${i}`, `CARTAO DEBITO|MERCADO ${'ABCDEFGHI'[i - 1]} - BR`, 10 + i, { category: 'Groceries' }); c.p.tx('pc-azul', '2026-12-12', 'PAGAMENTO PIX|BETO', 300); c.p.tx('pc-verde', '2026-12-12', 'Transferência Recebida|ANA', -300); c.g.ok({ acao: 'buscarBancos' }); return c.g; };
  const um = montarCaso(), todos = montarCaso(), ver = (g) => montar(g.ok({ acao: 'ler' }).dados); let B = ver(um); N.novosParaConferir(B).forEach((n) => { B = conferir(um, N.lancarNovo(B, n).ops); });
  const B2 = ver(todos), ops = N.lancarVarios(B2, N.novosParaConferir(B2)); assertEquals(ops.length, 2); const fim = conferir(todos, ops), r = (b) => b.lanc.map((l) => [l.data, l.tipo, l.descricao, l.valor, l.conta, l.destino].join('|')).sort();
  assertEquals(r(fim), r(B)); assertEquals(N.novosParaConferir(fim).length, 0);
});

Deno.test('trocar a conta de uma conexão: app e planilha concordam', () => {
  const { g, p } = iniciar(); p.tx('pc-azul', '2026-12-10', 'LOJA', 20); g.ok({ acao: 'buscarBancos' });
  const B = conferir(g, [{ acao: 'salvarBancos', itens: [{ id: 'pc-azul', conta: 'corrente2', modo: 'ajuste', desde: '2026-12-05' }] }]);
  assertEquals([B.novos.length, B.bancos.find((b) => b.id === 'pc-verde').conta || ''], [0, '']);
});

Deno.test('só vai para a planilha o que mudou', () => {
  assertEquals(diferenca({ id: '1', a: 1, b: '', c: 'x' }, { id: '1', a: 1, b: undefined, c: 'y', d: '' }), { id: '1', c: 'y' });
  assertEquals(diferenca({ id: '1', a: 1 }, { id: '1', a: '1' }), null); assertEquals(diferenca({ id: '1', a: 1 }, { id: '1', a: '' }), { id: '1', a: '' });
});

Deno.test('extratos OFX e CSV', async () => {
  const ofx = 'OFXHEADER:100\r\n<OFX><BANKACCTFROM><ACCTID>12345-6</BANKACCTFROM><BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261210120000[-3:BRT]<TRNAMT>-1.234,56<FITID>A1<MEMO>Compra &amp; venda</STMTTRN><STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261211<TRNAMT>50.00<FITID>A2<NAME>Pix<MEMO>recebido de Fulano</STMTTRN><STMTTRN><DTPOSTED>20261211<TRNAMT>50.00<FITID>A2<MEMO>x</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>99.10</LEDGERBAL></OFX>';
  const a = await I.lerTexto(ofx), b = await I.lerTexto(ofx);
  assertEquals(a.itens.map(({ id: _, ...i }) => i), [{ data: '2026-12-10', descricao: 'Compra & venda', valor: 1234.56, sentido: 'saida' }, { data: '2026-12-11', descricao: 'Pix recebido de Fulano', valor: 50, sentido: 'entrada' }]);
  assertEquals([a.final, a.saldo, a.itens.map((i) => i.id)], ['45-6', 99.1, b.itens.map((i) => i.id)]);
  const c = await I.lerTexto('Data,Valor,Identificador,Descrição\n10/12/2026,-20.50,id-1,"Pix, padaria"\n10/12/2026,-20.50,id-2,"Pix, padaria"\n11/12/2026,100.00,id-3,Recebido\n');
  assertEquals(c.itens.map((i) => [i.valor, i.sentido, i.descricao]), [[20.5, 'saida', 'Pix, padaria'], [20.5, 'saida', 'Pix, padaria'], [100, 'entrada', 'Recebido']]);
  const d = await I.lerTexto('date,title,amount\n2026-12-01,Loja 1/3,30\n2026-12-01,Loja 1/3,30\n2026-12-02,Pagamento recebido,-500\n', true);
  assertEquals(d.itens.map((i) => i.sentido), ['saida', 'saida', 'entrada']); assertEquals(new Set(d.itens.map((i) => i.id)).size, 3); assert(d.itens.every((i) => /^[\w-]{1,40}$/.test(i.id)));
  const e = await I.lerTexto('Extrato conta\n\nData;Histórico;Débito;Crédito;Saldo\n01/12/26;TARIFA;"1.016,74";;10\n02/12/26;SALARIO;;4.000,00;20\nTotal;;1;2;\n');
  assertEquals(e.itens.map((i) => [i.data, i.valor, i.sentido]), [['2026-12-01', 1016.74, 'saida'], ['2026-12-02', 4000, 'entrada']]);
  for (const t of ['%PDF-1.4', 'a,b\n1,2', 'data,valor,descricao\n']) { let erro = ''; try { await I.lerTexto(t); } catch (x) { erro = x.message; } assert(erro, t); }
  assertEquals(I.decodificar(new Uint8Array([0x44, 0xe9, 0x62])), 'Déb'); assertEquals(['1.234,56', '1,234.56', '-12.3', '1.000.000,00', '50'].map(I.numero), [1234.56, 1234.56, -12.3, 1000000, 50]);
  const { g } = iniciar(); const r = g.ok({ acao: 'importar', conta: 'corrente2', itens: a.itens }).dados.busca; assertEquals(r.novos, 2); assertEquals(g.ok({ acao: 'importar', conta: 'corrente2', itens: b.itens }).dados.busca.repetidos, 2);
});
