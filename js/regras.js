// Regras do dinheiro: só contas, sem tela e sem internet (por isso dá para testar tudo).
import { hoje, mesAtual, somaMes, ultimoDia, noMes, somaDias, diasEntre, num, arred, norm } from './util.js';

const NADA = 0.004;
export const SEM_ICONE = '📌';
export const ativo = (o) => !/^n/i.test(o?.ativo || '');
export const soma = (ls) => ls.reduce((s, l) => s + l.valor, 0);

/* ------------------------------------------------------------------ dados */
// Recebe os dados como vêm da planilha e devolve a "base" já normalizada e indexada.
export function montar(d) {
  const texto = (o, ...cs) => cs.forEach((c) => { o[c] = String(o[c] ?? ''); });
  const contas = (d.contas || []).map((c) => { const o = { ...c, fechamento: +c.fechamento || 0, vencimento: +c.vencimento || 0, saldo_inicial: num(c.saldo_inicial), limite: num(c.limite), data_saldo: String(c.data_saldo || '').slice(0, 10) }; texto(o, 'id', 'nome', 'banco', 'titular', 'conta_pagamento'); return o; });
  const B = {
    api: +d.api || 1, planilha: d.planilha || '', atualizado: d.atualizado || '', aparelho: d.aparelho || null, aparelhos: d.aparelhos || [], codigo_antigo: !!d.codigo_antigo, automacao: d.automacao || {}, ajustes: d.ajustes || {},
    contas, conta: new Map(contas.map((c) => [c.id, c])),
    categorias: (d.categorias || []).map((c) => ({ ...c, nome: String(c.nome), limite: num(c.limite), icone: c.icone && c.icone !== '•' ? String(c.icone) : SEM_ICONE })),
    lanc: [], plano: [], porId: new Map(), porMes: new Map(), porFatura: new Map(), pagoFatura: new Map(), grupos: new Map(),
    veiculos: (d.veiculos || []).map((v) => { const o = { ...v, tanque: num(v.tanque), km_inicial: num(v.km_inicial) }; texto(o, 'id', 'nome', 'placa', 'marca', 'modelo', 'ano', 'obs', 'combustivel'); return o; }),
    registros: (d.registros || []).map((r) => { const o = { ...r, km: num(r.km), valor: num(r.valor), litros: num(r.litros), preco_litro: num(r.preco_litro), proxima_km: num(r.proxima_km) }; texto(o, 'id', 'veiculo', 'data', 'tipo', 'descricao', 'local', 'bandeira', 'combustivel', 'servicos', 'proxima_data', 'lancamento', 'obs'); return o; }),
    revisoes: (d.revisoes || []).map((r) => ({ ...r, nome: String(r.nome), cada_km: num(r.cada_km), cada_meses: num(r.cada_meses), base_km: num(r.base_km), base_data: String(r.base_data || '') })),
    bancos: d.bancos || [], regras: d.regras || [],
    novos: (d.novos || []).map((n) => { const o = { ...n, valor: num(n.valor), confianca: +n.confianca || 0, parcela: +n.parcela || 0, parcelas: +n.parcelas || 0 }; texto(o, 'id', 'conta', 'data', 'descricao', 'titulo', 'categoria', 'destino', 'fatura', 'veiculo', 'motivo', 'par', 'lancamento', 'tipo', 'origem'); return o; })
  };
  for (const l0 of d.lancamentos || []) {
    const l = { ...l0, valor: num(l0.valor), data: String(l0.data || '').slice(0, 10), fatura: String(l0.fatura || '').slice(0, 7), parcela: +l0.parcela || 0, parcelas: +l0.parcelas || 0 };
    texto(l, 'id', 'conta', 'destino', 'descricao', 'categoria', 'grupo', 'obs', 'origem', 'veiculo', 'repete', 'situacao', 'criado_em');
    if (l.tipo === 'plano') { B.plano.push(l); continue; } // entrada planejada: só entra nas projeções
    if (!l.repete && l.grupo && /^recorrente mensal/i.test(l.obs)) l.repete = 'mensal'; // como a versão 1 marcava
    l.comp = competencia(B, l);
    B.lanc.push(l); B.porId.set(l.id, l);
    const juntar = (m, k) => { const a = m.get(k); if (a) a.push(l); else m.set(k, [l]); };
    juntar(B.porMes, l.comp);
    if (l.tipo === 'despesa' && ehCartao(B, l.conta)) juntar(B.porFatura, l.conta + '|' + l.comp);
    if (l.tipo === 'pagamento' && l.destino && l.fatura) juntar(B.pagoFatura, l.destino + '|' + l.fatura);
    if (l.grupo) juntar(B.grupos, l.grupo);
  }
  B.grupos.forEach((ls) => ls.sort((a, b) => a.comp.localeCompare(b.comp) || a.data.localeCompare(b.data) || a.parcela - b.parcela)); // pela data: conta fixa renovada não tem número de parcela
  return B;
}

export const ehCartao = (B, id) => B.conta.get(id)?.tipo === 'cartao';
export const cartoes = (B) => B.contas.filter((c) => c.tipo === 'cartao' && ativo(c));
export const contasCorrentes = (B) => B.contas.filter((c) => c.tipo !== 'cartao' && ativo(c));
export function categoria(B, nome, tipo = 'despesa') {
  return B.categorias.find((c) => c.nome === nome && c.tipo === tipo) || B.categorias.find((c) => c.nome === nome) || { nome: nome || 'Sem categoria', cor: '#7A8B96', icone: SEM_ICONE, tipo };
}
const nomeCat = (l) => l.categoria || 'Sem categoria';

/* ----------------------------------------------------------------- cartão */
// Em qual fatura (mês de vencimento, AAAA-MM) cai uma compra feita na data d?
export function faturaDaCompra(conta, d) {
  const F = conta.fechamento || 1, V = conta.vencimento || 1, ym = d.slice(0, 7);
  const fecha = +d.slice(8, 10) > Math.min(F, ultimoDia(ym)) ? somaMes(ym, 1) : ym;
  return V > F ? fecha : somaMes(fecha, 1);
}
export function datasDaFatura(conta, ym) {
  const F = conta.fechamento || 1, V = conta.vencimento || 1;
  return { venc: noMes(ym, V), fech: noMes(V > F ? ym : somaMes(ym, -1), F) };
}
// mês em que o gasto pesa: cartão = mês do vencimento da fatura; conta = mês da data
export function competencia(B, l) {
  if (l.tipo === 'despesa' && ehCartao(B, l.conta)) return l.fatura || (l.data ? faturaDaCompra(B.conta.get(l.conta), l.data) : '');
  return (l.data || '').slice(0, 7);
}
export function fatura(B, contaId, ym) {
  const conta = B.conta.get(contaId), itens = B.porFatura.get(contaId + '|' + ym) || [], pagamentos = B.pagoFatura.get(contaId + '|' + ym) || [];
  const { venc, fech } = datasDaFatura(conta, ym), h = hoje(), jaPagos = pagamentos.filter((l) => l.situacao !== 'pendente' && l.data <= h); // pagamento marcado para depois ainda não saiu da conta
  const total = soma(itens), pago = soma(jaPagos), agendado = pagamentos.find((l) => l.data > h) || null;
  const status = total > NADA && pago >= total - NADA ? 'paga' : total <= NADA ? 'vazia' : h > venc ? 'vencida' : h > fech ? 'fechada' : 'aberta';
  return { conta, ym, itens, total, pago, restante: Math.max(0, total - pago), venc, fech, status, pagamentos, agendado };
}
export const NOME_STATUS = { paga: 'Paga', vencida: 'Vencida', fechada: 'Fechada', aberta: 'Aberta', vazia: 'Sem gastos' };
export function faturasDoCartao(B, contaId) {
  const p = contaId + '|', meses = new Set([...B.porFatura.keys(), ...B.pagoFatura.keys()].filter((k) => k.startsWith(p)).map((k) => k.slice(p.length)));
  return [...meses].filter(Boolean).sort().map((ym) => fatura(B, contaId, ym));
}
export const faturaAtual = (_B, c) => faturaDaCompra(c, hoje()); // a que está recebendo compras agora

/* ----------------------------------------------------------------- saldos */
const efeito = (l, id) => (l.conta === id ? (l.tipo === 'entrada' ? l.valor : -l.valor) : 0) + (l.tipo === 'transferencia' && l.destino === id ? l.valor : 0);
const aconteceu = (l) => l.situacao !== 'pendente'; // "ainda vou pagar" não mexe no saldo
// saldo ao fim do dia (vale também para antes da data do saldo informado)
export function saldoEm(B, c, data) {
  const d0 = c.data_saldo; let s = c.saldo_inicial || 0;
  for (const l of B.lanc) {
    if ((l.conta !== c.id && l.destino !== c.id) || !aconteceu(l)) continue;
    if (!d0) { if (l.data <= data) s += efeito(l, c.id); }
    else if (data >= d0) { if (l.data > d0 && l.data <= data) s += efeito(l, c.id); }
    else if (l.data > data && l.data <= d0) s -= efeito(l, c.id);
  }
  return s;
}
export const saldoConta = (B, c) => saldoEm(B, c, c.data_saldo > hoje() ? c.data_saldo : hoje());
export const saldoTotal = (B) => contasCorrentes(B).reduce((s, c) => s + saldoConta(B, c), 0);

/* ---------------------------------------------------------------- a pagar */
const emConta = (B, l) => l.tipo === 'despesa' && l.conta && !ehCartao(B, l.conta);
export const aVencer = (B, l) => emConta(B, l) && l.valor > 0 && (l.data > hoje() || l.situacao === 'pendente');
// O que ainda falta pagar com vencimento no mês. No mês atual entram também os atrasados.
export function aPagar(B, ym) {
  const M = mesAtual(), serve = (m) => (ym === M ? m <= M : m === ym);
  const faturas = cartoes(B).flatMap((c) => faturasDoCartao(B, c.id).filter((f) => serve(f.ym) && f.restante > NADA));
  const contas = B.lanc.filter((l) => aVencer(B, l) && serve(l.data.slice(0, 7))).sort((a, b) => a.data.localeCompare(b.data));
  const totFaturas = faturas.reduce((s, f) => s + f.restante, 0), totContas = soma(contas);
  return { faturas, contas, totFaturas, totContas, total: totFaturas + totContas };
}
const itemFatura = (f) => ({ tipo: 'fatura', data: f.venc, titulo: 'Fatura ' + f.conta.nome, valor: f.restante, f, estimado: f.status === 'aberta', atrasado: f.venc < hoje() });
const itemConta = (l) => ({ tipo: 'conta', data: l.data, titulo: l.descricao || nomeCat(l), valor: l.valor, l, atrasado: l.data < hoje() });
const porData = (a, b) => a.data.localeCompare(b.data) || b.valor - a.valor;
export function itensAPagar(B, ym) { const p = aPagar(B, ym); return [...p.faturas.map(itemFatura), ...p.contas.map(itemConta)].sort(porData); }
// Vencimentos em ordem: atrasados, depois os próximos `dias`.
export function agenda(B, dias = 30) {
  const ate = somaDias(hoje(), dias);
  const fs = cartoes(B).flatMap((c) => faturasDoCartao(B, c.id).filter((f) => f.restante > NADA && f.venc <= ate)).map(itemFatura);
  return [...fs, ...B.lanc.filter((l) => aVencer(B, l) && l.data <= ate).map(itemConta)].sort(porData);
}

/* ------------------------------------------------------------ mês e médias */
export const gastosDoMes = (B, ym) => (B.porMes.get(ym) || []).filter((l) => l.tipo === 'despesa');
export const entradasDoMes = (B, ym) => (B.porMes.get(ym) || []).filter((l) => l.tipo === 'entrada');
export const somaPor = (ls, chave) => ls.reduce((r, l) => { const k = chave(l); r[k] = (r[k] || 0) + l.valor; return r; }, {});
export const porCategoria = (ls) => Object.entries(somaPor(ls, nomeCat)).map(([nome, v]) => ({ nome, v })).filter((x) => x.v > NADA).sort((a, b) => b.v - a.v);
const aVista = (ls) => ls.filter((l) => !(l.parcelas > 1) && l.repete !== 'mensal');
export const N_MESES = 6;
const primeiroMes = (B) => [...B.porMes.keys()].filter(Boolean).sort()[0] || '';

// janela de 6 meses terminando em `fim`; médias só nos meses que já têm dados
export function janela(B, fim) {
  const atual = mesAtual(), primeiro = primeiroMes(B), meses = Array.from({ length: N_MESES }, (_, i) => somaMes(fim, i - (N_MESES - 1)));
  const comDados = meses.filter((ym) => primeiro && ym >= primeiro && ym <= atual);
  const media = (f) => (comDados.length ? comDados.reduce((s, ym) => s + f(ym), 0) / comDados.length : 0);
  const porCat = (tipo, fonte, ref = fim) => {
    const r = {}, m = somaPor(fonte(B, ref), nomeCat);
    comDados.forEach((ym) => Object.entries(somaPor(fonte(B, ym), nomeCat)).forEach(([k, v]) => { r[k] = (r[k] || 0) + v; }));
    return Object.keys({ ...r, ...m }).map((k) => ({ nome: k, cat: categoria(B, k, tipo), media: (r[k] || 0) / (comDados.length || 1), total: r[k] || 0, mes: m[k] || 0 })).filter((x) => x.media > NADA || x.mes > NADA);
  };
  const porConta = () => B.contas.filter(ativo).map((c) => { const vals = meses.map((ym) => soma(gastosDoMes(B, ym).filter((l) => l.conta === c.id))); return { c, vals, media: media((ym) => vals[meses.indexOf(ym)]), mes: vals.at(-1) }; }).filter((x) => x.vals.some((v) => v > NADA)).sort((a, b) => b.media - a.media);
  return { fim, meses, comDados, media, porCat, porConta, ent: meses.map((ym) => soma(entradasDoMes(B, ym))), gas: meses.map((ym) => soma(gastosDoMes(B, ym))),
    mediaEnt: media((ym) => soma(entradasDoMes(B, ym))), mediaGas: media((ym) => soma(gastosDoMes(B, ym))), mediaVar: media((ym) => soma(aVista(gastosDoMes(B, ym)))) };
}
// meses fechados quando já houver 3 ou mais; senão inclui o mês atual
export function baseMedias(B) { const f = janela(B, somaMes(mesAtual(), -1)); return f.comDados.length >= 3 ? f : janela(B, mesAtual()); }
export const totalPlano = (B) => soma(B.plano);
export function entradaEsperada(B, J = baseMedias(B)) { const p = totalPlano(B); return p > NADA ? { valor: p, fonte: 'planejado' } : { valor: J.mediaEnt, fonte: 'média' }; }
export const fimDoMes = (ym) => { const f = noMes(ym, 31); return f > hoje() ? hoje() : f; };

export function projecao(B) {
  const J = baseMedias(B), E = entradaEsperada(B, J), atual = mesAtual(), saldoHoje = saldoTotal(B), pendente = aPagar(B, atual).total;
  let s = saldoHoje - pendente;
  const meses = Array.from({ length: N_MESES }, (_, i) => {
    const ym = somaMes(atual, i + 1), ls = gastosDoMes(B, ym), comp = soma(ls), est = Math.max(0, J.mediaVar - soma(aVista(ls)));
    s += E.valor - comp - est;
    return { ym, ls, comp, est, total: comp + est, ent: E.valor, saldo: s };
  });
  return { J, E, meses, saldoHoje, pendente, inicio: saldoHoje - pendente };
}
// parcelas que terminam: em `ym` esse valor já não pesa mais
export function parcelasQueAcabam(B) {
  return Array.from({ length: N_MESES }, (_, i) => somaMes(mesAtual(), i)).map((ym) => { const ls = gastosDoMes(B, ym).filter((l) => l.repete !== 'mensal' && l.parcelas > 1 && l.parcela === l.parcelas); return { ym: somaMes(ym, 1), v: soma(ls), ls }; }).filter((x) => x.v > NADA).sort((a, b) => b.v - a.v);
}

/* ------------------------------------------------------------ compromissos */
const FINANC = /financ|empr[eé]st|cons[oó]rcio|acordo|parcelamento/i;
export function compromissos(B) {
  const M = mesAtual(), h = hoje(), fixas = [], parcelas = [];
  B.grupos.forEach((ls, grupo) => {
    const l0 = ls.at(-1); if (l0.tipo !== 'despesa') return;
    const falta = ls.filter((l) => (ehCartao(B, l.conta) ? fatura(B, l.conta, l.comp).restante > NADA && l.comp >= M : aVencer(B, l)));
    if (!falta.length) return;
    const prox = falta[0], item = { grupo, ls, prox, conta: B.conta.get(prox.conta), titulo: prox.descricao || nomeCat(prox), categoria: prox.categoria, valor: prox.valor, dia: +prox.data.slice(8, 10) };
    if (l0.repete === 'mensal') fixas.push(item);
    else if (l0.parcelas > 1) parcelas.push({ ...item, faltam: falta.length, de: l0.parcelas, resta: arred(soma(falta)), fim: falta.at(-1).comp, divida: FINANC.test(prox.categoria + ' ' + prox.descricao + ' ' + prox.obs) });
  });
  const porMes = (ls) => ls.reduce((s, i) => s + i.valor, 0);
  fixas.sort((a, b) => b.valor - a.valor); parcelas.sort((a, b) => b.resta - a.resta);
  const dividas = parcelas.filter((p) => p.divida), compras = parcelas.filter((p) => !p.divida);
  return { fixas, dividas, compras, fixasMes: porMes(fixas), dividasMes: porMes(dividas), comprasMes: porMes(compras), resta: arred([...dividas, ...compras].reduce((s, p) => s + p.resta, 0)), h };
}

/* -------------------------------------------------------------- orçamentos */
export function orcamentos(B, ym = mesAtual()) {
  const gastos = somaPor(gastosDoMes(B, ym), nomeCat);
  return B.categorias.filter((c) => c.tipo === 'despesa' && c.limite > 0).map((c) => { const v = gastos[c.nome] || 0; return { cat: c, nome: c.nome, v, limite: c.limite, p: v / c.limite, falta: c.limite - v }; }).sort((a, b) => b.p - a.p);
}

/* ------------------------------------------------------------------ bancos */
// Compara o saldo que o banco informou com o que o app calcula.
export function conferirBancos(B) {
  return B.bancos.filter((b) => b.conta && b.modo !== 'ignorar' && b.tipo !== 'cartao' && B.conta.get(b.conta)).map((b) => {
    const c = B.conta.get(b.conta), app = saldoConta(B, c), banco = num(b.saldo);
    return { b, c, app, banco, dif: arred(banco - app), esperando: B.novos.filter((n) => n.conta === c.id && n.situacao === 'novo').length };
  });
}
export const bancoDaConta = (B, id) => B.bancos.find((b) => b.conta === id && b.modo !== 'ignorar');

/* ---------------------------------------------------- o que já foi digitado */
// Sugestões ao digitar: o que você já lançou, com categoria, conta e valor da última vez.
export function sugestoes(B, texto, tipo = 'despesa', max = 6) {
  const q = norm(texto), vistos = new Map();
  for (let i = B.lanc.length - 1; i >= 0; i--) {
    const l = B.lanc[i];
    if (l.tipo !== tipo || !l.descricao || /^ajuste /i.test(l.descricao) || l.data > hoje()) continue;
    const n = norm(l.descricao), pos = q ? n.indexOf(q) : 0;
    if (pos < 0 || n === '') continue;
    const v = vistos.get(n);
    if (v) { v.n++; if (l.data > v.l.data) v.l = l; } else vistos.set(n, { l, n: 1, inicio: q && (pos === 0 || n[pos - 1] === ' ') });
  }
  return [...vistos.values()].sort((a, b) => (b.inicio ? 1 : 0) - (a.inicio ? 1 : 0) || b.n - a.n || b.l.data.localeCompare(a.l.data)).slice(0, max).map((x) => x.l);
}
export function categoriasMaisUsadas(B, tipo) {
  const de = somaDias(hoje(), -120), n = {};
  B.lanc.forEach((l) => { if (l.data >= de && l.data <= hoje() && l.tipo === tipo && l.parcela < 2) n[l.categoria] = (n[l.categoria] || 0) + 1; });
  return B.categorias.filter((c) => c.tipo === tipo).sort((a, b) => (n[b.nome] || 0) - (n[a.nome] || 0));
}
export const diasDesde = (d) => diasEntre(d, hoje());
