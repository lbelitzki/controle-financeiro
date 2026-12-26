// deno test --allow-read testes/
import { assert, assertEquals } from './afirmar.js';
import { criarGoogle, planilhaAntiga } from './google_falso.js';

const CODIGO = Deno.readTextFileSync(new URL('../apps-script/Code.gs', import.meta.url));
const T = 'token-antigo-de-teste';
const lanc = (id, data, tipo, descricao, valor, extra = {}) => ({ id, data, tipo, descricao, valor, categoria: 'Outros', conta: 'corrente', ...extra });

function novo(lancamentos = [], op = {}) {
  const g = criarGoogle(op); planilhaAntiga(g, { lancamentos });
  g.rodar(CODIGO, 'preparar');
  g.pedir = (corpo, token = T) => g.post(CODIGO, { token, ...corpo });
  g.ok = (corpo, token) => { const r = g.pedir(corpo, token); assert(r.ok, r.erro); return r; };
  return g;
}
const achar = (l, id) => l.find((x) => x.id === id);

Deno.test('preparar: acrescenta colunas e abas sem perder nada e pode rodar de novo', () => {
  const g = criarGoogle();
  planilhaAntiga(g, { lancamentos: [lanc('l1', '2026-12-01', 'despesa', 'Padaria', 12.5), lanc('l2', '2026-12-02', 'entrada', 'Venda', 80, { categoria: 'Outros' })] });
  g.rodar(CODIGO, 'preparar');
  const depois = g.objetos('Lancamentos');
  assertEquals(depois.length, 2);
  assertEquals([depois[0].id, depois[0].data, depois[0].valor, depois[0].veiculo], ['l1', '2026-12-01', 12.5, '']);
  assert(g.aba('VeiculosRegistros') && g.aba('Bancos') && g.aba('Historico'));
  assertEquals(g.props.TOKEN, T); // o código antigo continua valendo
  assertEquals(g.arquivos.length, 1); // backup antes de mexer
  assertEquals(g.gatilhos.map((t) => t.fn).sort(), ['rotinaDiaria', 'rotinaTarde']);
  const foto = JSON.stringify(g.objetos('Lancamentos'));
  g.rodar(CODIGO, 'preparar');
  assertEquals(JSON.stringify(g.objetos('Lancamentos')), foto);
  assertEquals(g.gatilhos.length, 2);
  assertEquals(g.travado, false);
});

Deno.test('contas fixas antigas ganham a marca e são renovadas por 12 meses; encerradas não voltam', () => {
  const ls = [];
  for (let i = 0; i < 3; i++) ls.push(lanc('a' + i, `2026-${10 + i}-31`.replace('2026-11-31', '2026-11-30'), 'despesa', 'Academia', 90, { grupo: 'g1', parcela: i + 1, parcelas: 3, obs: 'Recorrente mensal' }));
  ls.push(lanc('b1', '2026-10-05', 'despesa', 'Curso', 50, { grupo: 'g2', obs: 'Recorrente mensal — até outubro' }));
  ls.push(lanc('c1', '2026-12-28', 'despesa', 'TV 10/12', 30, { grupo: 'g3', conta: 'cartao', fatura: '2027-01', obs: 'Recorrente mensal' }));
  const g = novo(ls), d = g.ok({ acao: 'ler' }).dados.lancamentos;
  const g1 = d.filter((l) => l.grupo === 'g1').map((l) => l.data).sort();
  assertEquals(g1.at(-1), '2027-12-31');
  assert(g1.includes('2027-02-28') && g1.includes('2027-04-30'));
  assertEquals(g1.length, 15);
  assertEquals(d.filter((l) => l.grupo === 'g2').length, 1);
  const g3 = d.filter((l) => l.grupo === 'g3');
  assertEquals([g3.length, g3.at(-1).fatura, g3.at(-1).data, g3.at(-1).descricao], [13, '2028-01', '2027-12-28', 'TV 10/12']);
  assert(d.filter((l) => l.grupo === 'g1').every((l) => l.repete === 'mensal'));
});

Deno.test('app antigo continua funcionando com o backend novo', () => {
  const g = novo([lanc('l1', '2026-12-01', 'despesa', 'Padaria', 12.5)]);
  const item = { ...g.ok({ acao: 'ler' }).dados.lancamentos[0], descricao: 'Padaria da esquina', valor: 13 };
  assertEquals(achar(g.ok({ acao: 'salvar', itens: [item] }).dados.lancamentos, 'l1').valor, 13);
  g.ok({ acao: 'salvar', itens: [lanc('l2', '2026-12-03', 'despesa', '=1+1', 5, { fatura: '', parcela: '', criado_em: '2026-12-03T10:00:00Z' })] });
  assertEquals(achar(g.ok({ acao: 'ler' }).dados.lancamentos, 'l2').descricao, '=1+1');
  assertEquals(g.ok({ acao: 'excluir', ids: ['l1', 'l1'] }).dados.lancamentos.length, 1);
  assertEquals(g.objetos('Lixeira')[0].descricao, 'Padaria da esquina');
  g.ok({ acao: 'adicionarCategoria', item: { nome: 'Pets', tipo: 'despesa', cor: '#123456', icone: '🐶' } });
  g.ok({ acao: 'removerCategoria', nome: 'Pets', tipo: 'despesa' });
  assert(!g.ok({ acao: 'ler' }).dados.categorias.some((c) => c.nome === 'Pets'));
  g.ok({ acao: 'salvarContas', itens: [{ id: 'corrente', nome: 'Azul', tipo: 'conta', saldo_inicial: 900, data_saldo: '2026-12-01' }] });
  assertEquals(achar(g.ok({ acao: 'ler' }).dados.contas, 'corrente').cor, '#3366AA'); // campo não enviado fica
});

Deno.test('textos com cara de data ou fórmula não são estragados pelo Sheets', () => {
  const g = novo([lanc('l1', '2026-12-01', 'despesa', 'Loja', 10)]);
  for (const t of ['3/10', '2026-11', '2026-11-05', '0012', '+55 45 99999', '-10', '@casa', "D'Ávila"]) {
    g.ok({ acao: 'salvar', itens: [{ id: 'l1', descricao: t, obs: t }] });
    const l = g.ok({ acao: 'ler' }).dados.lancamentos[0];
    assertEquals([String(l.descricao), String(l.obs)], [t, t]);
  }
});

Deno.test('acesso: aparelho com chave própria, convite de uso único, remoção e código antigo', () => {
  const g = novo();
  assertEquals(g.pedir({ acao: 'ler' }, 'errado').erro, 'nao_autorizado');
  assertEquals(g.pedir({ acao: 'ler' }, '').erro, 'nao_autorizado');
  assert(g.dormiu >= 1600);
  const cel = g.ok({ acao: 'registrarAparelho', nome: 'Celular <b>Ana</b>' }).dados;
  assert(cel.token.length === 64 && !JSON.stringify(g.props).includes(cel.token)); // só o resumo fica guardado
  assertEquals(cel.nome, 'Celular  b Ana /b');
  assertEquals(g.ok({ acao: 'ler' }, cel.token).dados.aparelho.id, cel.id);
  const conv = g.ok({ acao: 'convidar' }, cel.token).dados.convite;
  assertEquals(g.pedir({ acao: 'entrar', convite: 'chute' }).ok, false);
  const pc = g.pedir({ acao: 'entrar', convite: conv, nome: 'PC' }).dados;
  assertEquals(g.pedir({ acao: 'entrar', convite: conv, nome: 'Outro' }).ok, false); // já usado
  const conv2 = g.ok({ acao: 'convidar' }, cel.token).dados.convite;
  g.agora += 31 * 60000;
  assertEquals(g.pedir({ acao: 'entrar', convite: conv2 }).ok, false); // venceu
  assert(!g.pedir({ acao: 'desativarCodigo' }).ok); // com o próprio código antigo não dá
  g.ok({ acao: 'desativarCodigo' }, cel.token);
  assertEquals(g.pedir({ acao: 'ler' }).erro, 'nao_autorizado');
  g.ok({ acao: 'removerAparelho', id: pc.id }, cel.token);
  assertEquals(g.pedir({ acao: 'ler' }, pc.token).erro, 'nao_autorizado');
  g.rodar(CODIGO, 'trocarToken');
  assertEquals(g.pedir({ acao: 'ler' }, cel.token).erro, 'nao_autorizado');
  assertEquals(JSON.parse(g.rodar(CODIGO, 'doGet').texto).ok, false); // abrir o endereço não mostra nada
});

Deno.test('funções da janela do Pluggy não respondem fora da planilha', () => {
  const g = novo(); g.ui = false;
  for (const [f, a] of [['acessosDoPluggy'], ['salvarAcessoPluggy', {}], ['removerAcessoPluggy', 'x']]) {
    let erro = ''; try { g.rodar(CODIGO, f, a); } catch (e) { erro = e.message; }
    assert(/getUi/.test(erro), f);
  }
  assertEquals(g.rodar(CODIGO, 'codigoDoApp'), undefined);
});

Deno.test('validação: recusa o que não faz sentido e não grava nada pela metade', () => {
  const g = novo([lanc('l1', '2026-12-01', 'despesa', 'Padaria', 12.5)]), foto = JSON.stringify(g.objetos('Lancamentos'));
  const ruins = [{ data: '2026-02-30' }, { data: '26/12/2026' }, { valor: 'abc' }, { valor: 1e12 }, { conta: 'nao_existe' }, { tipo: 'roubo' }, { descricao: 'x'.repeat(501) }, { fatura: '2026-13' }, { veiculo: 'v9' }, { descricao: { a: 1 } }, { situacao: 'talvez' }];
  for (const r of ruins) assert(!g.pedir({ acao: 'salvar', itens: [{ id: 'l1', descricao: 'mudou' }, { ...lanc('n1', '2026-12-05', 'despesa', 'Novo', 1), ...r }] }).ok, JSON.stringify(r));
  assert(!g.pedir({ acao: 'salvar', itens: [{ id: 'l1', descricao: 'mudou' }, { id: 'sumido', valor: 3 }] }).ok); // alteração de item excluído
  assert(!g.pedir({ acao: 'salvar', itens: Array.from({ length: 501 }, (_, i) => lanc('m' + i, '2026-12-05', 'despesa', 'x', 1)) }).ok);
  assert(!g.pedir({ acao: 'formatarTudo' }).ok);
  assertEquals(JSON.stringify(g.objetos('Lancamentos')), foto);
});

Deno.test('lote: uma operação com erro não impede as outras; tudo vira histórico', () => {
  const g = novo([lanc('l1', '2026-12-01', 'despesa', 'Padaria', 12.5), lanc('l2', '2026-12-01', 'despesa', 'Farmácia', 20)]);
  const r = g.ok({ acao: 'lote', ops: [{ acao: 'salvar', itens: [{ id: 'l1', valor: 15 }] }, { acao: 'salvar', itens: [{ id: 'l1', data: '2026-99-01' }] }, { acao: 'excluir', ids: ['l2'] }, { acao: 'salvar', itens: [lanc('l3', '2026-12-04', 'despesa', 'Novo', 3)] }] });
  assertEquals(r.resultados.map((x) => x.ok), [true, false, true, true]);
  assertEquals(r.dados.lancamentos.map((l) => [l.id, l.valor]), [['l1', 15], ['l3', 3]]);
  assertEquals(g.objetos('Lancamentos').map((l) => [l.id, l.valor]), [['l1', 15], ['l3', 3]]);
  const h = g.ok({ acao: 'historico' }).dados;
  assertEquals(h.slice(0, 3).map((x) => x.acao), ['criou', 'excluiu', 'alterou']);
  assertEquals(JSON.parse(h[2].antes), { valor: 12.5 });
});

Deno.test('passa de 1.000 linhas sem erro e grava em poucas idas à planilha', () => {
  const g = novo([lanc('l0', '2026-12-01', 'despesa', 'x', 1)]);
  for (let k = 0; k < 3; k++) { g.gravacoes = 0; g.ok({ acao: 'salvar', itens: Array.from({ length: 450 }, (_, i) => lanc(`k${k}_${i}`, '2026-12-05', 'despesa', 'Item ' + i, i + 1)) }); assert(g.gravacoes <= 3, String(g.gravacoes)); }
  assertEquals(g.ok({ acao: 'ler' }).dados.lancamentos.length, 1351);
  g.ok({ acao: 'excluir', ids: Array.from({ length: 400 }, (_, i) => `k1_${i}`) });
  const d = g.ok({ acao: 'salvar', itens: [{ id: 'k2_449', valor: 9 }] }).dados.lancamentos;
  assertEquals([d.length, achar(d, 'k2_449').valor, achar(g.objetos('Lancamentos'), 'k2_449').valor], [951, 9, 9]);
});

Deno.test('categorias: renomear leva junto os lançamentos; orçamento fica guardado', () => {
  const g = novo([lanc('l1', '2026-12-01', 'despesa', 'Feira', 10, { categoria: 'Mercado' }), lanc('l2', '2026-12-01', 'entrada', 'Venda', 10, { categoria: 'Outros' })]);
  const d = g.ok({ acao: 'salvarCategoria', item: { nome: 'Supermercado', tipo: 'despesa', cor: '#112233', icone: '🛒', limite: 1500 }, antes: { nome: 'Mercado' } }).dados;
  assertEquals(achar(d.lancamentos, 'l1').categoria, 'Supermercado');
  assertEquals(d.categorias.find((c) => c.nome === 'Supermercado').limite, 1500);
  assert(!g.pedir({ acao: 'salvarCategoria', item: { nome: 'Outros', tipo: 'despesa', cor: '#112233', icone: 'x' }, antes: { nome: 'Supermercado' } }).ok);
});

Deno.test('veículos: cadastro, registro ligado ao lançamento, revisão e exclusão protegida', () => {
  const g = novo();
  g.ok({ acao: 'salvarVeiculos', itens: [{ id: 'v1', nome: 'Carro', tipo: 'carro', placa: 'ABC1D23', combustivel: 'Flex', tanque: 50, km_inicial: 42000, ativo: 'sim' }, { id: 'v2', nome: 'Moto', tipo: 'moto', ativo: 'sim' }] });
  const d = g.ok({ acao: 'lote', ops: [
    { acao: 'salvar', itens: [lanc('l1', '2026-12-20', 'despesa', 'Posto Sol', 200, { categoria: 'Combustível', veiculo: 'v1' })] },
    { acao: 'salvarRegistros', itens: [{ id: 'r1', veiculo: 'v1', data: '2026-12-20', tipo: 'abastecimento', km: 42500, valor: 200, bandeira: 'Shell', combustivel: 'Gasolina', litros: 31.25, preco_litro: 6.4, tanque_cheio: 'sim', lancamento: 'l1' }] },
    { acao: 'salvarRevisoes', itens: [{ id: 'p1', veiculo: 'v1', nome: 'Óleo do motor', cada_km: 10000, cada_meses: 12, base_km: 42000, base_data: '2026-12-01', ativo: 'sim' }] }] }).dados;
  assertEquals([d.registros[0].litros, d.registros[0].bandeira, d.revisoes[0].cada_km], [31.25, 'Shell', 10000]);
  assert(!g.pedir({ acao: 'salvarRegistros', itens: [{ id: 'r2', veiculo: 'v9', data: '2026-12-20', tipo: 'oleo' }] }).ok);
  assert(/histórico/.test(g.pedir({ acao: 'excluirVeiculos', ids: ['v1'] }).erro));
  assertEquals(g.ok({ acao: 'excluirVeiculos', ids: ['v2'] }).dados.veiculos.length, 1);
  assertEquals(g.ok({ acao: 'excluirRegistros', ids: ['r1'] }).dados.registros.length, 0);
});

Deno.test('lembretes por e-mail: só quando ligado e com algo a pagar', () => {
  const g = novo([lanc('l1', '2026-12-26', 'despesa', 'Escola', 700), lanc('l2', '2026-12-10', 'despesa', 'Luz', 150, { conta: 'cartao', fatura: '2026-12' }), lanc('l3', '2026-12-30', 'despesa', 'Longe', 9)]);
  g.rodar(CODIGO, 'rotinaDiaria'); assertEquals(g.emails.length, 0);
  assert(!g.pedir({ acao: 'salvarAjustes', itens: { lembrete_email: 'nada' } }).ok);
  assert(!g.pedir({ acao: 'salvarAjustes', itens: { outra: '1' } }).ok);
  g.ok({ acao: 'salvarAjustes', itens: { lembrete_email: 'ana@exemplo.com', lembrete_dias: '3' } });
  g.rodar(CODIGO, 'rotinaDiaria');
  assertEquals(g.emails.length, 1);
  assert(/Escola: R\$ 700,00/.test(g.emails[0].corpo) && /Fatura Cartão Azul: R\$ 150,00/.test(g.emails[0].corpo) && !/Longe/.test(g.emails[0].corpo));
  assertEquals(g.props.ERRO_ROTINA, '');
  assert(g.props.ULTIMO_BACKUP);
});

Deno.test('lembretes: revisões do plano pelo km e pelo tempo, sozinhas só na segunda', () => {
  const g = novo(), ab = (id, data, km) => ({ id, veiculo: 'v1', data, tipo: 'abastecimento', km, valor: 200, litros: 33 }), p = (id, nome, e) => ({ id, veiculo: 'v1', nome, ativo: 'sim', ...e });
  g.ok({ acao: 'salvarAjustes', itens: { lembrete_email: 'ana@exemplo.com', lembrete_dias: '2' } });
  g.ok({ acao: 'salvarVeiculos', itens: [{ id: 'v1', nome: 'Carro', tipo: 'carro', ativo: 'sim' }, { id: 'v2', nome: 'Vendido', tipo: 'moto', ativo: 'não' }] });
  g.ok({ acao: 'salvarRegistros', itens: [{ id: 'o', veiculo: 'v1', data: '2026-06-10', tipo: 'oleo', km: 31500, servicos: 'Óleo do motor, Filtro de óleo' }, ab('a', '2026-11-01', 40000), ab('b', '2026-12-21', 41000)] }); // 20 km por dia
  g.ok({ acao: 'salvarRevisoes', itens: [p('1', 'Óleo do motor', { cada_km: 10000 }), p('2', 'Bateria', { cada_meses: 36, base_data: '2023-12-20' }), p('3', 'Velas', { cada_km: 40000, base_km: 30000 }), p('4', 'Correia', { cada_km: 60000 }), { ...p('5', 'Relação', { cada_meses: 1, base_data: '2026-01-01' }), veiculo: 'v2' }] });
  g.rodar(CODIGO, 'enviarLembretes_'); assertEquals(g.emails.length, 0); // sexta, sem conta nenhuma: espera
  g.agora = Date.parse('2026-12-28T10:00:00Z'); g.rodar(CODIGO, 'enviarLembretes_');
  assertEquals([g.emails.length, g.emails[0].assunto], [1, 'Finanças: revisão de veículo']);
  assertEquals(g.emails[0].corpo.split('\n').filter((l) => l[0] === '•'), ['• Carro: Óleo do motor, faltam 360 km', '• Carro: Bateria, venceu em 20/12']);
  g.agora = Date.parse('2026-12-29T10:00:00Z'); g.ok({ acao: 'salvar', itens: [lanc('l1', '2026-12-30', 'despesa', 'Escola', 700)] }); g.rodar(CODIGO, 'enviarLembretes_');
  assert(/1 vencimento/.test(g.emails[1].assunto) && /Escola/.test(g.emails[1].corpo) && /Óleo do motor, faltam 340 km/.test(g.emails[1].corpo), g.emails[1]?.corpo); // em outro dia vai junto com a conta
});

Deno.test('quem mexe direto na planilha: anotação ao lado não se perde e linha digitada entra no app', () => {
  const g = novo([lanc('l1', '2026-12-01', 'despesa', 'Padaria', 12.5)]), aba = g.aba('Lancamentos'), col = aba.getLastColumn();
  aba.getRange(2, col + 2).setValue('conferir com a Ana'); aba.getRange(40, col + 2).setValue('só uma nota solta');
  const cab = aba.getRange(1, 1, 1, col).getValues()[0], mao = { data: '20/12/2026', tipo: 'despesa', descricao: 'Feira', categoria: 'Outros', valor: 35, conta: 'corrente' };
  aba.getRange(3, 1, 1, col).setValues([cab.map((c) => mao[c] ?? '')]);
  let ls = g.ok({ acao: 'ler' }).dados.lancamentos; assertEquals([ls.length, ls[1].data, ls[1].id], [2, '2026-12-20', '']);
  g.ok({ acao: 'salvar', itens: [{ id: 'l1', valor: 13 }] }); assertEquals(aba.getRange(2, col + 2).getValue(), 'conferir com a Ana');
  g.rodar(CODIGO, 'rotinaDiaria'); ls = g.ok({ acao: 'ler' }).dados.lancamentos; assertEquals(ls.length, 2); assert(/^m\w{12}$/.test(ls[1].id), ls[1].id);
  assertEquals(g.ok({ acao: 'salvar', itens: [{ id: ls[1].id, valor: 36 }] }).dados.lancamentos[1].valor, 36); assertEquals(aba.getRange(40, col + 2).getValue(), 'só uma nota solta');
  assert(g.gatilhos.every((t) => t.fuso === 'America/Sao_Paulo'));
});

Deno.test('backup: guarda 30 dias e só apaga cópias dele mesmo', () => {
  const g = novo();
  for (let i = 0; i < 40; i++) { g.agora += 86400000; g.rodar(CODIGO, 'rotinaDiaria'); }
  const vivos = g.arquivos.filter((a) => !a.lixo).length;
  assert(vivos >= 30 && vivos <= 32, String(vivos));
});

Deno.test('planilha ocupada devolve erro claro e a trava sempre é solta', () => {
  const g = novo(); g.travado = true;
  assertEquals(g.pedir({ acao: 'salvar', itens: [lanc('x', '2026-12-05', 'despesa', 'x', 1)] }).erro, 'ocupado');
  g.travado = false;
  g.pedir({ acao: 'salvar', itens: [{ id: 'x' }] });
  assertEquals(g.travado, false);
});
