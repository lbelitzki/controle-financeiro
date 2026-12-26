// Família inventada para ver o app funcionando sem planilha nem banco de verdade.
// Nomes, valores, placas e números não são de ninguém.
import { criarGoogle, planilhaAntiga } from './google_falso.js';
import { criarPluggy } from './pluggy_falso.js';
import { somaDias, somaMes, noMes, hoje } from '../js/util.js';
import { montar, saldoConta, faturasDoCartao } from '../js/regras.js';

export const T = 'token-antigo-de-teste';

export function montarExemplo(CODIGO, { agora = Date.now(), pluggy = true, veiculos = true } = {}) {
  const p = criarPluggy(), g = criarGoogle({ agora, pluggy: p.responder }), h = hoje(), mes = h.slice(0, 7);
  let semente = 7; const sorte = (a, b) => { semente = (semente * 16807) % 2147483647; return a + (semente / 2147483647) * (b - a); }, um = (l) => l[Math.floor(sorte(0, l.length))], c2 = (v) => Math.round(v * 100) / 100;
  let n = 0; const L = [], lanc = (data, tipo, descricao, valor, categoria, conta, e = {}) => { L.push({ id: 'x' + ++n, data, tipo, descricao, valor: c2(valor), categoria, conta, ...e }); return L.at(-1); };
  const faturaDe = (cartao, d) => { const f = cartao === 'cartao' ? 28 : 8, v = cartao === 'cartao' ? 7 : 14, dia = +d.slice(8), m = d.slice(0, 7); return somaMes(m, (dia > f ? 1 : 0) + (v <= f ? 1 : 0)); };
  const cartao = (d, nome, valor, cat, conta, parcelas = 1) => { const g0 = parcelas > 1 ? 'g' + ++n : ''; for (let k = 0; k < parcelas; k++) lanc(d, 'despesa', nome, valor / parcelas, cat, conta, { fatura: somaMes(faturaDe(conta, d), k), ...(parcelas > 1 ? { parcela: k + 1, parcelas, grupo: g0 } : {}) }); };

  const LOJAS = { Mercado: ['Mercado Central', 'Mercado Bom Preço', 'Padaria Estrela', 'Hortifruti Verde'], Restaurante: ['Pizzaria Forno', 'Lanche da Praça', 'Restaurante Sabor', 'Sorveteria Gelada'], Saúde: ['Farmácia Vida', 'Clínica Bem Estar'], Casa: ['Casa e Cia', 'Loja do Lar'], 'Compras online': ['Loja Virtual', 'Marketplace'], 'Viagem e lazer': ['Cinema', 'Parque das Águas'] };
  for (let k = -7; k <= 0; k++) { // o dia a dia dos últimos meses
    const m = somaMes(mes, k), ate = k ? noMes(m, 31) : h, cabe = (d) => d <= ate;
    [['Mercado', 7, 45, 310], ['Restaurante', 5, 28, 140], ['Saúde', 2, 25, 160], ['Casa', 1, 60, 260], ['Compras online', 2, 40, 220], ['Viagem e lazer', 1, 40, 180]].forEach(([cat, vezes, a, b]) => { for (let i = 0; i < vezes; i++) { const d = noMes(m, 1 + Math.floor(sorte(0, 28))), v = sorte(a, b); if (!cabe(d)) continue; if (sorte(0, 1) < 0.62) cartao(d, um(LOJAS[cat]), v, cat, um(['cartao', 'cartao', 'cartao2'])); else lanc(d, 'despesa', um(LOJAS[cat]), v, cat, um(['corrente', 'corrente2'])); } });
    const sal = noMes(m, 5), extra = noMes(m, 18); if (cabe(sal)) lanc(sal, 'entrada', 'Salário', 6800, 'Salário', 'corrente'); if (cabe(extra)) lanc(extra, 'entrada', 'Aulas particulares', sorte(1900, 2900), 'Pix recebido', 'corrente2');
  }
  // contas fixas, do jeito que a versão 1 guardava (12 meses numerados)
  [['Aluguel', 1450, 'Casa', 'corrente', 10], ['Internet', 119.9, 'Casa', 'corrente', 12], ['Energia elétrica', 218, 'Casa', 'corrente', 15], ['Escola', 690, 'Outros', 'corrente2', 8], ['Plano de saúde', 412.5, 'Saúde', 'corrente', 20]].forEach(([nome, v, cat, conta, dia]) => { for (let k = 0; k < 12; k++) lanc(noMes(somaMes(mes, k - 5), dia), 'despesa', nome, v, cat, conta, { grupo: 'fixa' + nome.length + dia, parcela: k + 1, parcelas: 12, obs: 'Recorrente mensal' }); });
  [['Streaming de filmes', 44.9, 'cartao', 9], ['Música', 23.9, 'cartao', 16], ['Armazenamento na nuvem', 14.9, 'cartao2', 3]].forEach(([nome, v, conta, dia]) => { for (let k = 0; k < 12; k++) { const d = noMes(somaMes(mes, k - 5), dia); lanc(d, 'despesa', nome, v, 'Assinaturas', conta, { grupo: 'fixa' + nome.length + dia, parcela: k + 1, parcelas: 12, obs: 'Recorrente mensal', fatura: faturaDe(conta, d) }); } });
  for (let k = 0; k < 24; k++) lanc(noMes(somaMes(mes, k - 9), 22), 'despesa', 'Empréstimo da obra', 640, 'Financiamentos', 'corrente', { grupo: 'emp1', parcela: k + 1, parcelas: 24 });
  cartao(somaDias(h, -70), 'Geladeira', 3290, 'Casa', 'cartao', 10); cartao(somaDias(h, -40), 'Passagens de avião', 1860, 'Viagem e lazer', 'cartao', 6); cartao(somaDias(h, -100), 'Celular', 2199, 'Compras', 'cartao2', 5);
  lanc(somaDias(h, 3), 'despesa', 'Presente da Lia', 180, 'Compras', 'corrente2'); lanc(somaDias(h, -4), 'transferencia', 'Transferência', 500, '', 'corrente', { destino: 'corrente2' });
  lanc(h, 'plano', 'Salário', 6800, 'Salário', 'corrente', { obs: 'Entrada planejada (média mensal)' }); lanc(h, 'plano', 'Aulas particulares', 2300, 'Pix recebido', 'corrente2', { obs: 'Entrada planejada (média mensal)' });

  // combustível e oficina que já estavam no app, ainda sem veículo
  const POSTOS = [['Posto Shell Avenida', 'Shell'], ['Posto Ipiranga Centro', 'Ipiranga'], ['Auto Posto Boa Vista', '']], carro = [], moto = [];
  for (let i = 9, km = 61240; i >= 0; i--) { const d = somaDias(h, -i * 19 - 6), n9 = 9 - i, l = sorte(34, 43), pr = sorte(5.95, 6.29) * (n9 % 5 === 3 ? 0.69 : 1), po = um(POSTOS); km += Math.round(l * sorte(10.4, 12.3) * (n9 % 5 === 4 ? 0.71 : 1)); /* etanol: mais barato e rende menos */ carro.push({ d, km, l: c2(l), pr: +pr.toFixed(2), po, x: lanc(d, 'despesa', po[0], l * +pr.toFixed(2), 'Combustível', 'corrente') }); }
  for (let i = 7, km = 18420; i >= 0; i--) { const d = somaDias(h, -i * 24 - 9), l = sorte(11, 15.5), pr = sorte(6.35, 6.79), po = um(POSTOS); km += Math.round(l * sorte(21, 25)); moto.push({ d, km, l: c2(l), pr: +pr.toFixed(2), po, x: lanc(d, 'despesa', po[0], l * +pr.toFixed(2), 'Combustível', 'corrente2') }); }
  lanc(somaDias(h, -2), 'despesa', 'Posto Shell Avenida', 90, 'Combustível', 'corrente'); lanc(somaDias(h, -11), 'despesa', 'Pedágio ABC1D23 Rodovia', 14.6, 'Transporte', 'corrente'); lanc(somaDias(h, -52), 'despesa', 'Oficina do Bairro', 380, 'Veículo', 'corrente');

  // saldo de abertura e pagamento das faturas que já venceram, para as contas fecharem
  planilhaAntiga(g, { lancamentos: L.map((l) => ({ origem: 'app', criado_em: l.data, ...l })) });
  const abre = noMes(somaMes(mes, -8), 31); ['corrente', 'corrente2'].forEach((c, i) => { const a = g.aba('Contas'), li = a.v.findIndex((x) => x[0] === c); a.v[li][8] = i ? 1900 : 2600; a.v[li][9] = abre; });
  g.rodar(CODIGO, 'preparar');
  const CAT = { Mercado: ['🛒', '#2E7D52'], Restaurante: ['🍽️', '#C2691C'], Combustível: ['⛽', '#B8860B'], Veículo: ['🔧', '#6B4F3A'], Transporte: ['🚌', '#2F6FB0'], Casa: ['🏠', '#0E8A8A'], Saúde: ['💊', '#C0392B'], Assinaturas: ['📺', '#6A4BC2'], 'Compras online': ['📦', '#8A5A2B'], Compras: ['🛍️', '#C2417F'], Seguros: ['🛡️', '#3D4FB8'], Tarifas: ['🏦', '#4B5563'], 'Pix enviado': ['↗️', '#0E7C86'], Financiamentos: ['🏗️', '#5B6B2F'], 'Viagem e lazer': ['✈️', '#00A6E0'], Outros: ['📌', '#4B5563'], Salário: ['💼', '#1B7F55'], 'Pix recebido': ['↙️', '#0E7C86'], Reembolso: ['↩️', '#3D4FB8'] };
  const abaCat = g.aba('Categorias'); abaCat.v.forEach((l) => { const c = CAT[l[0]]; if (c) { l[2] = c[1]; l[3] = c[0]; } });
  g.pedir = (c) => g.post(CODIGO, { token: T, enxuto: true, ...c }); g.ok = (c) => { const r = g.pedir(c); if (!r.ok) throw new Error(c.acao + ': ' + r.erro); return r; };
  const pagas = []; for (const c of ['cartao', 'cartao2']) for (let k = -8; k <= 0; k++) { const m = somaMes(mes, k), v = L.filter((l) => l.conta === c && l.fatura === m).reduce((s, l) => s + l.valor, 0), d = noMes(m, c === 'cartao' ? 7 : 14); if (v > 0 && d < h) pagas.push({ id: `pg_${c}_${m}`, data: d, tipo: 'pagamento', descricao: 'Pagamento de fatura', categoria: 'Pagamento de fatura', valor: c2(v), conta: c === 'cartao' ? 'corrente' : 'corrente2', destino: c, fatura: m }); }
  g.ok({ acao: 'salvar', itens: pagas });
  g.ok({ acao: 'salvarContas', itens: [{ id: 'cartao', limite: 9000 }, { id: 'cartao2', limite: 4500 }] });
  [['Mercado', 1500], ['Restaurante', 500], ['Combustível', 700]].forEach(([nome, limite]) => g.ok({ acao: 'salvarCategoria', item: { nome, tipo: 'despesa', limite } }));

  if (veiculos) {
    g.ok({ acao: 'salvarVeiculos', itens: [{ id: 'carro', nome: 'Carro', tipo: 'carro', marca: 'Fiat', modelo: 'Argo 1.3', ano: 2021, placa: 'ABC1D23', combustivel: 'flex', tanque: 47, km_inicial: 60800, cor: '#2F6FB0', ativo: 'sim' }, { id: 'moto', nome: 'Moto', tipo: 'moto', marca: 'Yamaha', modelo: 'Fazer 250', ano: 2022, placa: 'XYZ9K87', combustivel: 'gasolina', tanque: 14, km_inicial: 18200, cor: '#C0392B', ativo: 'sim' }] });
    const ab = (v) => (o, i) => ({ id: `ab_${v}_${i}`, veiculo: v, data: o.d, tipo: 'abastecimento', km: o.km, valor: o.x.valor, local: o.po[0], bandeira: o.po[1], combustivel: v === 'carro' && i % 5 === 3 ? 'Etanol' : 'Gasolina comum', litros: o.l, preco_litro: o.pr, tanque_cheio: 'sim', lancamento: o.x.id });
    g.ok({ acao: 'salvarRegistros', itens: [...carro.map(ab('carro')), ...moto.map(ab('moto'))] }); g.ok({ acao: 'salvar', itens: [...carro.map((o) => ({ id: o.x.id, veiculo: 'carro' })), ...moto.map((o) => ({ id: o.x.id, veiculo: 'moto' }))] });
    g.ok({ acao: 'salvarRegistros', itens: [
      { id: 'm1', veiculo: 'carro', data: somaDias(h, -160), tipo: 'oleo', km: carro[1].km, valor: 289, descricao: 'Troca de óleo', local: 'Auto Center Norte', servicos: 'Óleo do motor, Filtro de óleo', obs: '5W30 sintético' },
      { id: 'm2', veiculo: 'carro', data: somaDias(h, -90), tipo: 'pneu', km: carro[5].km, valor: 1580, descricao: 'Quatro pneus novos', local: 'Pneus Sul', servicos: 'Pneus, Alinhamento e balanceamento' },
      { id: 'm3', veiculo: 'carro', data: somaDias(h, -210), tipo: 'documento', valor: 1240, descricao: 'IPVA', proxima_data: somaDias(h, 24) },
      { id: 'm4', veiculo: 'moto', data: somaDias(h, -130), tipo: 'oleo', km: moto[2].km, valor: 95, descricao: 'Troca de óleo', local: 'Oficina Duas Rodas', servicos: 'Óleo do motor' },
      { id: 'm5', veiculo: 'moto', data: somaDias(h, -75), tipo: 'manutencao', km: moto[4].km, valor: 420, descricao: 'Kit relação', local: 'Oficina Duas Rodas', servicos: 'Relação' },
      { id: 'm6', veiculo: 'carro', data: somaDias(h, -33), tipo: 'lavagem', valor: 60, descricao: 'Lavagem completa', local: 'Lava Car' }] });
    g.ok({ acao: 'salvarRevisoes', itens: [{ id: 'r1', veiculo: 'carro', nome: 'Óleo do motor', cada_km: 10000, cada_meses: 12, ativo: 'sim' }, { id: 'r2', veiculo: 'carro', nome: 'Filtro de ar', cada_km: 15000, cada_meses: 12, base_km: 52000, base_data: somaDias(h, -300), ativo: 'sim' }, { id: 'r3', veiculo: 'carro', nome: 'Correia dentada', cada_km: 60000, cada_meses: 48, base_km: 4000, base_data: somaDias(h, -900), ativo: 'sim' }, { id: 'r4', veiculo: 'moto', nome: 'Óleo do motor', cada_km: 1800, cada_meses: 6, ativo: 'sim' }, { id: 'r5', veiculo: 'moto', nome: 'Relação', cada_km: 15000, ativo: 'sim' }, { id: 'r6', veiculo: 'moto', nome: 'Fluido de freio', cada_meses: 24, ativo: 'sim' }] });
  }
  if (pluggy) {
    const item = Object.keys(p.itens)[0]; p.itens[item].lastUpdatedAt = new Date(agora - 5 * 3600000).toISOString();
    const d = (k) => somaDias(h, -k), ja = L.filter((l) => l.conta === 'corrente' && l.tipo === 'despesa' && !l.obs && l.data >= d(20) && l.data <= h).slice(0, 5);
    ja.forEach((l) => p.tx('pc-azul', l.data, l.descricao.toUpperCase(), l.valor));
    p.tx('pc-azul', d(1), 'CARTAO DEBITO|MERCADO CENTRAL - BR', 87.4, { category: 'Groceries' }); p.tx('pc-azul', d(1), 'AUTO POSTO BOA VISTA', 210.35, { category: 'Gas stations' }); p.tx('pc-azul', d(2), 'PAGAMENTO PIX|JOAO PEREIRA', 65);
    p.tx('pc-azul', d(3), 'PAGAMENTO PIX|BETO SILVA', 300); p.tx('pc-verde', d(3), 'Transferência Recebida|ANA SILVA', -300); p.tx('pc-verde', d(2), 'FARMACIA VIDA LTDA', 42.9, { category: 'Pharmacy' }); p.tx('pc-verde', d(5), 'Transferência recebida|CLIENTE DA AULA', -350);
    p.tx('pc-cartao', d(2), 'PIZZARIA FORNO', 96.8, { category: 'Eating out' }); p.tx('pc-cartao', d(4), 'Loja Virtual Tenis', 119.97, { category: 'Online shopping', creditCardMetadata: { installmentNumber: 1, totalInstallments: 3 } }); p.tx('pc-cartao', d(6), 'ESTORNO LOJA VIRTUAL', -59.9);
    const B = montar(g.ok({ acao: 'ler' }).dados), cs = p.contas[item]; // saldo do banco = o do app mais o que ainda falta conferir
    cs[0].balance = c2(saldoConta(B, B.conta.get('corrente')) - 87.4 - 210.35 - 65 - 300); cs[1].balance = c2(saldoConta(B, B.conta.get('corrente2')) + 300 - 42.9 + 350);
    cs[2].balance = c2(faturasDoCartao(B, 'cartao').filter((f) => f.venc >= h).reduce((s, f) => s + f.restante, 0)); cs[2].creditData = { creditLimit: 9000, availableCreditLimit: c2(9000 - cs[2].balance) };
    g.rodar(CODIGO, 'salvarAcessoPluggy', { nome: 'Ana', id: p.id, secret: p.secret, itens: item });
    g.ok({ acao: 'salvarBancos', itens: [['pc-azul', 'corrente'], ['pc-verde', 'corrente2'], ['pc-cartao', 'cartao']].map(([id, conta]) => ({ id, conta, desde: somaDias(h, -20), modo: 'perguntar' })) });
    g.ok({ acao: 'buscarBancos' });
  }
  return { g, p };
}
