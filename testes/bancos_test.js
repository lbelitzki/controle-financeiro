import { assert, assertEquals } from './afirmar.js';
import { criarGoogle, planilhaAntiga } from './google_falso.js';
import { criarPluggy } from './pluggy_falso.js';

const CODIGO = Deno.readTextFileSync(new URL('../apps-script/Code.gs', import.meta.url));
const T = 'token-antigo-de-teste';
const lanc = (id, data, tipo, descricao, valor, extra = {}) => ({ id, data, tipo, descricao, valor, categoria: 'Outros', conta: 'corrente', ...extra });
const MAPA = { 'pc-azul': 'corrente', 'pc-verde': 'corrente2', 'pc-cartao': 'cartao' };

function cenario(lancamentos = [], { modo = 'perguntar', desde = '2026-12-01', modos = {} } = {}) {
  const p = criarPluggy(), g = criarGoogle({ pluggy: p.responder });
  planilhaAntiga(g, { lancamentos }); g.rodar(CODIGO, 'preparar');
  g.pedir = (c) => g.post(CODIGO, { token: T, ...c });
  g.ok = (c) => { const r = g.pedir(c); assert(r.ok, r.erro); return r.dados; };
  g.msg = g.rodar(CODIGO, 'salvarAcessoPluggy', { nome: 'Ana', id: p.id, secret: p.secret, itens: 'itemId: ' + Object.keys(p.itens)[0] });
  g.ok({ acao: 'salvarBancos', itens: Object.entries(MAPA).map(([id, conta]) => ({ id, conta, desde, modo: modos[id] || modo })) });
  g.buscar = () => { const d = g.ok({ acao: 'buscarBancos' }); g.d = d; return d; };
  g.n = (id) => g.objetos('BancosNovos').find((x) => x.id === id);
  g.l = (f) => g.objetos('Lancamentos').filter(typeof f === 'function' ? f : (x) => x.id === f);
  return { p, g };
}

Deno.test('conectar: testa o acesso, guarda o segredo só nas propriedades e lista as contas', () => {
  const { g, p } = cenario();
  assert(/Sicredi \(conta\), Nubank \(conta\), .*cartão/.test(g.msg), g.msg);
  const tudo = JSON.stringify(g.abas.map((a) => a.v)) + JSON.stringify(g.ok({ acao: 'ler' }));
  assert(!tudo.includes(p.secret) && !tudo.includes(p.id));
  const b = g.objetos('Bancos').find((x) => x.id === 'pc-cartao');
  assertEquals([b.saldo, b.limite, b.disponivel, b.tipo, b.final], [900, 5000, 4100, 'cartao', '4321']);
  for (const [d, re] of [[{ id: 'x', secret: p.secret, itens: 'y' }, /Client ID/], [{ id: p.id, secret: 'curto', itens: 'y' }, /Secret/], [{ id: p.id, secret: p.secret, itens: '' }, /itemId/], [{ id: p.id, secret: p.secret + 'errado', itens: Object.keys(p.itens)[0] }, /errado/]]) {
    let e = ''; try { g.rodar(CODIGO, 'salvarAcessoPluggy', d); } catch (x) { e = x.message; } assert(re.test(e), e);
  }
});

Deno.test('usa a rota nova, segue as páginas e não repete na segunda busca', () => {
  const { g, p } = cenario(); p.porPagina = 2;
  for (let i = 1; i <= 5; i++) p.tx('pc-azul', `2026-12-0${i}`, 'CARTAO DEBITO|MERCADO BOM - BR', 10 + i, { category: 'Groceries' });
  assertEquals(g.buscar().busca.novos, 5);
  assert(p.pedidos.every((x) => !/ \/transactions/.test(x)));
  const foto = JSON.stringify(g.objetos('BancosNovos'));
  assertEquals(g.buscar().busca.novos, 5);
  assertEquals(JSON.stringify(g.objetos('BancosNovos')), foto);
  const n = g.objetos('BancosNovos')[0];
  assertEquals([n.titulo, n.categoria, n.tipo, n.situacao, n.data], ['Mercado Bom', 'Mercado', 'despesa', 'novo', '2026-12-01']);
});

Deno.test('reconhece o que já estava no app, um para um', () => {
  const { g, p } = cenario([
    lanc('l1', '2026-12-03', 'despesa', 'Padaria', 12.5), lanc('l2', '2026-12-10', 'despesa', 'Farmácia Central', 45),
    lanc('l3', '2026-12-05', 'entrada', 'Venda', 200), lanc('l4', '2026-12-12', 'transferencia', 'Transferência', 300, { destino: 'corrente2' }),
    lanc('l5', '2026-12-20', 'despesa', 'Tênis 2/3', 100, { conta: 'cartao', parcela: 2, parcelas: 3, grupo: 'g', fatura: '2027-01' })]);
  p.tx('pc-azul', '2026-12-02', 'Padaria do Zé', 12.5); p.tx('pc-azul', '2026-12-04', 'Padaria do Zé', 12.5); // só uma das duas já estava
  p.tx('pc-azul', '2026-12-11', 'FARMACIA CENTRAL', 45); p.tx('pc-azul', '2026-12-05', 'PIX RECEBIDO|FULANO', -200);
  p.tx('pc-azul', '2026-12-12', 'PAGAMENTO PIX|BETO', 300); p.tx('pc-verde', '2026-12-12', 'Transferência Recebida|ANA', -300);
  p.tx('pc-cartao', '2026-12-19', 'Tenis Loja', 100.02, { creditCardMetadata: { installmentNumber: 2, totalInstallments: 3 } });
  const b = g.buscar().busca;
  assertEquals([b.ja_estavam, b.novos], [6, 1]);
  assertEquals(g.objetos('Lancamentos').length, 5);
  assert(g.l('l2')[0].banco_id && g.l('l4')[0].banco_id);
});

Deno.test('conta prevista: o banco confirma, corrige valor e data; previsto parecido só sugere', () => {
  const { g, p } = cenario([lanc('p1', '2026-12-28', 'despesa', 'Energia Copel', 150, { categoria: 'Casa', grupo: 'g', obs: 'Recorrente mensal' }), lanc('p2', '2026-12-27', 'despesa', 'Aula de violão', 80, { categoria: 'Casa' })]);
  p.tx('pc-azul', '2026-12-24', 'DEBITO AUTOMATICO|COPEL DISTRIBUICAO', 163.22); p.tx('pc-azul', '2026-12-24', 'PAGAMENTO PIX|MARIA SOUZA', 80);
  g.buscar();
  const [a, b] = g.objetos('BancosNovos').filter((x) => x.situacao === 'novo');
  assertEquals([a.motivo, a.lancamento, a.confianca, a.titulo], ['previsto', 'p1', 2, 'Energia Copel']);
  assertEquals([b.motivo, b.lancamento, b.confianca], ['previsto', 'p2', 1]);
});

Deno.test('modo automático: lança o seguro, confirma previstos e deixa a dúvida para a pessoa', () => {
  const { g, p } = cenario([lanc('p1', '2026-12-28', 'despesa', 'Energia Copel', 150, { categoria: 'Casa' })], { modo: 'automatico' });
  p.tx('pc-azul', '2026-12-24', 'DEBITO AUTOMATICO|COPEL DISTRIBUICAO', 163.22); p.tx('pc-azul', '2026-12-24', 'PAGAMENTO PIX|MARIA SOUZA', 80, { category: 'Transfer - PIX' });
  p.tx('pc-azul', '2026-12-23', 'CARTAO DEBITO|AUTO POSTO SOL - BR', 120, { category: 'Gas stations' });
  const b = g.buscar().busca;
  assertEquals([b.lancados, b.novos], [2, 1]);
  assertEquals([g.l('p1')[0].valor, g.l('p1')[0].data], [163.22, '2026-12-24']);
  const posto = g.l((x) => x.descricao === 'Auto Posto Sol')[0];
  assertEquals([posto.categoria, posto.valor, posto.autor, posto.tipo], ['Combustível', 120, 'Banco', 'despesa']);
  assertEquals(g.objetos('BancosNovos').find((x) => x.situacao === 'novo').titulo, 'Pix para Maria Souza');
  assertEquals(g.buscar().busca.lancados, 0);
  assertEquals(g.l(() => true).length, 2);
});

Deno.test('modo ajuste do mês: soma as saídas num lançamento só e separa combustível, entradas e fatura', () => {
  const { g, p } = cenario([lanc('c1', '2026-12-10', 'despesa', 'Compra', 350, { conta: 'cartao', fatura: '2027-01' })], { modo: 'ajuste' });
  p.tx('pc-azul', '2026-12-20', 'CARTAO DEBITO|MERCADO BOM', 100.1); p.tx('pc-azul', '2026-12-21', 'PAGAMENTO PIX|JOAO', 50.2);
  p.tx('pc-azul', '2026-12-22', 'CARTAO DEBITO|POSTO SOL', 80, { category: 'Gas stations' }); p.tx('pc-azul', '2026-12-23', 'SALARIO EMPRESA', -3000, { category: 'Salary' });
  p.tx('pc-azul', '2026-12-24', 'PAGAMENTO CARTAO DE CREDITO', 350);
  p.tx('pc-azul', '2026-11-30', 'Antes da data combinada', 999);
  g.buscar();
  const aj = g.l((x) => /^Ajuste/.test(x.descricao));
  assertEquals([aj.length, aj[0].descricao, aj[0].valor, aj[0].data], [1, 'Ajuste dezembro', 150.3, '2026-12-21']);
  assert(/Mercado Bom 100,10, Pix para Joao 50,20/.test(aj[0].obs), aj[0].obs);
  const pg = g.l((x) => x.tipo === 'pagamento')[0];
  assertEquals([pg.destino, pg.fatura, pg.valor], ['cartao', '2027-01', 350]);
  assertEquals(g.l((x) => x.tipo === 'entrada')[0].categoria, 'Salário');
  p.tx('pc-azul', '2026-12-25', 'CARTAO DEBITO|PADARIA', 9.7);
  g.buscar();
  assertEquals(g.l((x) => /^Ajuste/.test(x.descricao)).map((x) => x.valor), [160]);
  // o banco troca o número de um lançamento: não pode somar de novo
  p.txs['pc-azul'][0].id = 'tx-refeito'; g.buscar();
  assertEquals(g.l((x) => /^Ajuste/.test(x.descricao)).map((x) => x.valor), [160]);
});

Deno.test('transferência entre contas da casa vira uma só, não gasto', () => {
  const { g, p } = cenario([], { modo: 'automatico' });
  const s = p.tx('pc-azul', '2026-12-20', 'PAGAMENTO PIX|12345678901 BETO SILVA', 500); g.buscar();
  assertEquals([g.n(s.id).tipo, g.n(s.id).destino, g.n(s.id).situacao], ['transferencia', 'corrente2', 'novo']); // espera o outro lado
  p.tx('pc-verde', '2026-12-21', 'Transferência recebida pelo Pix|ANA LIMA', -500); g.buscar();
  const t = g.l(() => true);
  assertEquals([t.length, t[0].tipo, t[0].conta, t[0].destino, t[0].valor], [1, 'transferencia', 'corrente', 'corrente2', 500]);
  assert(g.objetos('BancosNovos').every((x) => x.situacao === 'lancado' && x.lancamento === t[0].id));
  // valores iguais entre pessoas de fora não são juntados
  p.tx('pc-azul', '2026-12-22', 'PAGAMENTO PIX|CARLOS', 77); p.tx('pc-verde', '2026-12-22', 'Transferência recebida pelo Pix|DIANA', -77); g.buscar();
  assertEquals(g.objetos('BancosNovos').filter((x) => x.valor === 77).map((x) => [x.tipo, x.par]), [['despesa', ''], ['entrada', '']]);
});

Deno.test('cartão: fatura certa, parcelas futuras, estorno e pagamento recebido', () => {
  const { g, p } = cenario([lanc('v1', '2026-10-10', 'despesa', 'Livraria Boa', 60, { conta: 'cartao', categoria: 'Compras', fatura: '2026-11' })], { modo: 'automatico' });
  p.faturas['pc-cartao'] = [{ id: 'f12', dueDate: '2026-12-07T00:00:00.000Z' }];
  // fechada em 28/11: o banco diz "2026-11" (mês em que fecha) e vence em 12 → aprende o desvio de 1 mês
  p.tx('pc-cartao', '2026-12-01', 'Restaurante Um', 40, { category: 'Eating out', creditCardMetadata: { billId: 'f12', billForecastDate: '2026-11' } });
  p.tx('pc-cartao', '2026-12-02', 'Restaurante Dois', 41, { category: 'Eating out', creditCardMetadata: { billForecastDate: '2026-11' } }); // atrasada na fatura anterior
  p.tx('pc-cartao', '2026-12-28', 'Restaurante Tres', 42, { category: 'Eating out' });
  p.tx('pc-cartao', '2026-12-05', 'Loja De Moveis 1/10', 60.31, { category: 'Shopping' });
  p.tx('pc-cartao', '2027-01-05', 'Loja De Moveis 2/10', 60.31, { status: 'PENDING' });
  p.tx('pc-cartao', '2026-12-06', 'Livraria Boa', -60, { category: 'Shopping' });
  p.tx('pc-cartao', '2026-12-07', 'Pagamento recebido', -900, { operationType: 'PAGAMENTO_FATURA' });
  p.tx('pc-cartao', '2026-12-08', 'SALDO EM ATRASO', 900);
  g.agora = Date.parse('2026-12-28T20:00:00Z'); g.buscar();
  const f = (d) => g.l((x) => x.descricao === d).map((x) => x.fatura);
  assertEquals([f('Restaurante Um'), f('Restaurante Dois'), f('Restaurante Tres')], [['2026-12'], ['2026-12'], ['2027-01']]);
  const mov = g.l((x) => x.descricao === 'Loja De Moveis');
  assertEquals([mov.length, mov[0].fatura, mov[9].fatura, mov[9].parcela, new Set(mov.map((x) => x.grupo)).size], [10, '2027-01', '2027-10', 10, 1]);
  const est = g.l((x) => /^Estorno/.test(x.descricao))[0];
  assertEquals([est.valor, est.categoria, est.tipo], [-60, 'Compras', 'despesa']);
  assert(!g.l((x) => Math.abs(x.valor) === 900).length);
  // mês seguinte: a 2/10 confirmada é reconhecida, não duplica
  p.txs['pc-cartao'].find((t) => /2\/10/.test(t.description)).status = 'POSTED';
  g.agora = Date.parse('2027-01-06T20:00:00Z'); g.buscar();
  assertEquals(g.l((x) => x.descricao === 'Loja De Moveis').length, 10);
});

Deno.test('banco que não informa parcela: reconhece a parcela da fatura do mês', () => {
  const ls = [1, 2, 3].map((i) => lanc('m' + i, '2026-11-20', 'despesa', 'Capacete', i === 1 ? 60.36 : 60.31, { conta: 'cartao', parcela: i, parcelas: 3, grupo: 'g', fatura: ['2026-12', '2027-01', '2027-02'][i - 1] }));
  const { g, p } = cenario(ls, { modo: 'automatico' });
  p.tx('pc-cartao', '2026-12-20', 'MERCADOPAGO *CAPACETE', 60.31);
  assertEquals([g.buscar().busca.ja_estavam, g.l(() => true).length, g.n('tx-1')?.lancamento ?? g.objetos('BancosNovos')[0].lancamento], [1, 3, 'm2']);
});

Deno.test('valor corrigido, compra cancelada e número trocado pelo banco', () => {
  const { g, p } = cenario([], { modo: 'automatico' });
  const a = p.tx('pc-cartao', '2026-12-10', 'Streaming Gringo', 50, { category: 'Video streaming', status: 'PENDING' }), b = p.tx('pc-cartao', '2026-12-11', 'Hotel Longe', 300, { category: 'Accommodation' });
  p.tx('pc-cartao', '2026-12-12', 'Coisa Estranha', 33);
  g.buscar(); const antes = g.l(() => true).length;
  a.amount = 52.3; a.status = 'POSTED'; b.id = 'tx-novo-numero'; b.date = '2026-12-13T10:00:00Z'; p.txs['pc-cartao'].splice(2, 1);
  g.buscar();
  assertEquals(g.l((x) => /Streaming/.test(x.descricao)).map((x) => x.valor), [52.3]);
  assertEquals([g.l(() => true).length, g.l((x) => /Hotel/.test(x.descricao))[0].banco_id], [antes, 'tx-novo-numero']);
  assertEquals([g.objetos('BancosNovos').find((x) => /Estranha/.test(x.descricao)).situacao], ['ignorado']);
});

Deno.test('regras aprendidas e placa do veículo', () => {
  const { g, p } = cenario([], { modo: 'automatico' });
  g.ok({ acao: 'salvarVeiculos', itens: [{ id: 'v1', nome: 'Carro', tipo: 'carro', placa: 'ABC-1D23', ativo: 'sim' }, { id: 'v2', nome: 'Moto', tipo: 'moto', ativo: 'sim' }] });
  g.ok({ acao: 'salvarRegras', itens: [{ id: 'r1', contem: 'joao souza', sentido: 'saida', tipo: 'despesa', titulo: 'Futebol', categoria: 'Saúde', acao: 'lancar' }, { id: 'r2', contem: 'cofrinho', acao: 'ignorar' }] });
  p.tx('pc-azul', '2026-12-20', 'PAGAMENTO PIX|JOÃO SOUZA', 20); p.tx('pc-azul', '2026-12-20', 'GUARDADO NO COFRINHO', 500); p.tx('pc-azul', '2026-12-21', 'PASSAGEM PEDAGIO ABC1D23 BR277', 18.4, { category: 'Tolls and in vehicle payment' });
  g.buscar();
  assertEquals(g.l((x) => x.valor === 20).map((x) => [x.descricao, x.categoria]), [['Futebol', 'Saúde']]);
  assertEquals(g.l((x) => x.valor === 500).length, 0);
  assertEquals(g.l((x) => x.valor === 18.4).map((x) => [x.veiculo, x.categoria, x.descricao]), [['v1', 'Transporte', 'Pedágio ABC1D23 BR277']]);
});

Deno.test('compra estornada se anula; parcela de compra desconhecida pergunta; motos vão para a moto', () => {
  const { g, p } = cenario([], { modo: 'automatico' });
  g.ok({ acao: 'salvarVeiculos', itens: [{ id: 'v1', nome: 'Carro', tipo: 'carro', ativo: 'sim' }, { id: 'v2', nome: 'Moto', tipo: 'moto', ativo: 'sim' }] });
  p.tx('pc-cartao', '2026-12-15', 'Ec *Lojalivre 4/10', 28.65, { category: 'Vehicle maintenance' }); p.tx('pc-cartao', '2026-12-16', 'Estorno de "Ec *Lojalivre 4/10"', -28.65);
  p.tx('pc-cartao', '2026-12-17', 'Geladeira Boa 3/12', 210, { category: 'Shopping' });
  p.tx('pc-azul', '2026-12-17', 'CARTAO DEBITO|KOGUT MOTOS - BR', 30, { category: 'Shopping' });
  p.tx('pc-azul', '2026-12-18', 'TRANSFERÊNCIA CONTA SALÁRIO|***.111.222-** ANA LIMA', -2500, { category: 'Income' });
  p.tx('pc-azul', '2026-12-18', 'APLIC POUPANCA - PROG', 100, { category: 'Fixed income' });
  const b = g.buscar().busca;
  assertEquals(g.objetos('BancosNovos').filter((x) => x.valor === 28.65).map((x) => [x.situacao, x.motivo]), [['ignorado', 'anulado'], ['ignorado', 'anulado']]);
  assertEquals(g.objetos('BancosNovos').filter((x) => x.situacao === 'novo').map((x) => x.titulo), ['Aplicação na poupança', 'Geladeira Boa']);
  assertEquals(g.l((x) => x.valor === 30).map((x) => [x.categoria, x.veiculo]), [['Veículo', 'v2']]);
  assertEquals(g.l((x) => x.tipo === 'entrada').map((x) => [x.descricao, x.categoria]), [['Salário', 'Salário']]);
  assertEquals([b.novos, b.lancados], [2, 2]);
});

Deno.test('categoria aprendida com o que já foi lançado antes', () => {
  const { g, p } = cenario([lanc('h1', '2026-10-01', 'despesa', 'Dona Benta', 30, { categoria: 'Restaurante' }), lanc('h2', '2026-10-09', 'despesa', 'Dona Benta Lanches', 25, { categoria: 'Restaurante' })]);
  p.tx('pc-cartao', '2026-12-20', 'DONA BENTA LTDA', 31);
  g.buscar();
  const n = g.objetos('BancosNovos')[0];
  assertEquals([n.categoria, n.motivo, n.confianca], ['Restaurante', 'historico', 2]);
});

Deno.test('trocar a ligação de uma conta refaz o que estava esperando no lugar certo', () => {
  const { g, p } = cenario();
  p.tx('pc-azul', '2026-12-20', 'Loja X', 10); g.buscar();
  g.ok({ acao: 'salvarBancos', itens: [{ id: 'pc-azul', conta: 'corrente2' }] }); // corrente2 estava com pc-verde
  assertEquals(g.objetos('BancosNovos').length, 0);
  assertEquals(g.objetos('Bancos').find((b) => b.id === 'pc-verde').conta, '');
  g.buscar();
  assertEquals(g.objetos('BancosNovos').map((n) => n.conta), ['corrente2']);
});

Deno.test('erros do Pluggy aparecem claros e não derrubam o resto', () => {
  const { g, p } = cenario();
  p.tx('pc-verde', '2026-12-20', 'Loja Y', 10); p.falhas['accountId=pc-azul'] = 500;
  let b = g.buscar().busca; assertEquals([b.novos, b.erros.length], [1, 1]);
  p.falhas = {}; p.itens[Object.keys(p.itens)[0]].status = 'LOGIN_ERROR';
  b = g.buscar().busca; assert(/reconecte/.test(b.erros[0]));
  assertEquals(g.objetos('Bancos')[0].situacao, 'erro');
  g.cache = {}; p.falhas = { auth: 'CLIENT_SECRET_EXPIRED' };
  g.rodar(CODIGO, 'rotinaTarde'); assert(/venceu/.test(g.props.ERRO_ROTINA));
  p.falhas = {}; g.cache = { }; p.itens[Object.keys(p.itens)[0]].status = 'UPDATED'; g.rodar(CODIGO, 'rotinaTarde'); assertEquals(g.props.ERRO_ROTINA, '');
  p.chaves++; // a chave guardada venceu antes da hora: pede outra sozinho
  assertEquals(g.buscar().busca.erros, []);
  assertEquals(g.rodar(CODIGO, 'removerAcessoPluggy', 'Ana'), 'Acesso removido. Os lançamentos já feitos continuam no app.');
  assertEquals([g.objetos('Bancos').length, g.buscar().busca.ligado], [0, false]);
});

Deno.test('extrato em arquivo: reconhece, não repete e convive com o Pluggy', () => {
  const { g, p } = cenario([lanc('l1', '2026-12-03', 'despesa', 'Padaria', 12.5)]);
  const itens = [{ id: 'arq1', data: '2026-12-03', descricao: 'Compra no débito - Padaria', valor: 12.5, sentido: 'saida' }, { id: 'arq2', data: '2026-12-04', descricao: 'Pix recebido - Carla', valor: 90, sentido: 'entrada' }];
  let b = g.ok({ acao: 'importar', conta: 'corrente', itens }).busca; assertEquals([b.novos, b.ja_estavam], [1, 1]);
  b = g.ok({ acao: 'importar', conta: 'corrente', itens }).busca; assertEquals([b.novos, b.ja_estavam], [0, 0]);
  p.tx('pc-azul', '2026-12-04', 'PIX RECEBIDO|CARLA', -90); g.buscar();
  assertEquals(g.objetos('BancosNovos').length, 2); // o mesmo Pix, agora pelo Pluggy, não entra de novo
  assert(!g.pedir({ acao: 'importar', conta: 'nada', itens }).ok);
  assertEquals(g.ok({ acao: 'importar', conta: 'cartao', itens: [{ id: 'c1', data: '2026-12-20', descricao: 'Loja Parcela 2/5', valor: 10, sentido: 'saida' }] }).novos.find((n) => n.id === 'c1').parcelas, 5);
});

Deno.test('se o lançamento não foi gravado, o item do banco continua esperando', () => {
  const { g, p } = cenario(); const t = p.tx('pc-azul', '2026-12-20', 'PAGAMENTO PIX|JOAO', 20); g.buscar();
  const r = g.pedir({ acao: 'lote', ops: [{ acao: 'salvar', itens: [lanc('n1', '2026-13-40', 'despesa', 'Data impossível', 20)] }, { acao: 'resolverNovos', itens: [{ id: t.id, situacao: 'lancado', lancamento: 'n1' }] }] });
  assertEquals(r.resultados.map((x) => !!x.erro), [true, true]); assertEquals([g.n(t.id).situacao, g.l('n1').length], ['novo', 0]);
});

Deno.test('confirmar no app: resolver, criar lançamento e regra num lote só', () => {
  const { g, p } = cenario(); const t = p.tx('pc-azul', '2026-12-20', 'PAGAMENTO PIX|JOAO', 20); g.buscar();
  const d = g.ok({ acao: 'lote', ops: [{ acao: 'salvar', itens: [lanc('n1', '2026-12-20', 'despesa', 'Futebol', 20, { banco_id: t.id })] }, { acao: 'resolverNovos', itens: [{ id: t.id, situacao: 'lancado', lancamento: 'n1' }, { id: 'inexistente', situacao: 'lancado' }] }] });
  assertEquals(d.novos.map((n) => [n.situacao, n.lancamento]), [['lancado', 'n1']]);
  assertEquals(g.buscar().busca.novos, 0);
});
