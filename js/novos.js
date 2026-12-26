// Caixa de entrada dos bancos: transforma o que o banco trouxe em lançamentos.
import { MESES_LONGOS, somaMes, somaDias, diasEntre, arred, norm, novoId, paraCampo } from './util.js';
import { faturaDaCompra } from './regras.js';

// Transferência entre contas suas chega dos dois lados: aparece uma vez só, pelo lado de onde saiu.
export function novosParaConferir(B) {
  const abertos = B.novos.filter((n) => n.situacao === 'novo' && B.conta.has(n.conta)), ids = new Set(abertos.map((n) => n.id));
  return abertos.filter((n) => !(n.sentido === 'entrada' && n.par && ids.has(n.par)));
}
export const ehSeguro = (B, n) => { const par = n.par && B.novos.find((x) => x.id === n.par); return n.confianca >= 2 && !(/^(transferencia|pagamento)$/.test(n.tipo) && !n.destino) && !(n.parcela > 1 && n.motivo !== 'previsto') && (!par || par.situacao === 'novo'); };
export const MOTIVOS = { regra: 'sua regra', placa: 'placa do veículo', historico: 'seu histórico', banco: 'categoria do banco', previsto: 'já estava previsto', estorno: 'estorno', transferencia: 'entre suas contas', pagamento_fatura: 'pagamento de fatura', novo: 'primeira vez', ja_lancado: 'já estava no app', fantasma: 'linha sem valor real', anulado: 'compra e estorno se anularam', sumiu: 'o banco retirou' };

// `so` = o outro lado da transferência não faz parte (você disse que não era transferência)
const resolver = (n, lancamento, situacao = 'lancado', so = false) => ({ acao: 'resolverNovos', itens: [n.id, so ? '' : n.par].filter(Boolean).map((id) => ({ id, situacao, lancamento })) });

// Confirmar um item. `e` traz o que a pessoa mudou (título, categoria, veículo…).
export function lancarNovo(B, n, e = {}) {
  const x = { ...n, ...e }, conta = B.conta.get(n.conta), cartao = conta.tipo === 'cartao', previsto = n.motivo === 'previsto' && !e.separado && B.porId.get(n.lancamento);
  if (previsto) {
    const it = { id: previsto.id, valor: x.valor, data: x.data, situacao: '', banco_id: n.id };
    if (cartao && x.fatura) it.fatura = x.fatura;
    if (e.titulo) it.descricao = e.titulo;
    if (e.categoria) it.categoria = e.categoria;
    if (e.veiculo !== undefined) it.veiculo = e.veiculo;
    return { id: previsto.id, ops: [{ acao: 'salvar', itens: [it] }, resolver(n, previsto.id)] };
  }
  const base = { data: x.data, tipo: x.tipo, descricao: x.titulo, categoria: x.tipo === 'transferencia' ? '' : x.categoria || '', valor: x.valor, conta: n.conta, veiculo: x.veiculo || '', obs: x.obs || '' };
  if (x.tipo === 'entrada') base.origem = x.titulo;
  if (x.tipo === 'transferencia' && n.sentido === 'entrada') { base.conta = x.destino; base.destino = n.conta; }
  else if (x.tipo === 'transferencia' || x.tipo === 'pagamento') base.destino = x.destino || '';
  if (x.tipo === 'pagamento') { base.fatura = x.fatura || ''; base.categoria = 'Pagamento de fatura'; }
  if (x.tipo === 'despesa' && n.sentido === 'entrada') base.valor = -base.valor;
  if (x.tipo === 'despesa' && cartao) base.fatura = x.fatura || faturaDaCompra(conta, x.data);
  const total = cartao && x.tipo === 'despesa' && x.parcelas > 1 ? x.parcelas : 1, p0 = total > 1 ? x.parcela || 1 : 1, grupo = total > 1 ? novoId('g') : '', itens = [];
  for (let i = p0; i <= total; i++) itens.push({ id: novoId('l'), ...base, ...(total > 1 ? { parcela: i, parcelas: total, grupo, fatura: somaMes(base.fatura, i - p0) } : {}), ...(i === p0 ? { banco_id: n.id } : {}) });
  return { id: itens[0].id, ops: [{ acao: 'salvar', itens }, resolver(n, itens[0].id, 'lancado', x.tipo !== 'transferencia')] };
}
// Vários de uma vez: um pedido para gravar e outro para dar baixa na lista.
export function lancarVarios(B, ns, e = {}) {
  const ops = ns.flatMap((n) => lancarNovo(B, n, e).ops), saida = [];
  ['salvar', 'resolverNovos'].forEach((acao) => { const itens = ops.filter((o) => o.acao === acao).flatMap((o) => o.itens); for (let i = 0; i < itens.length; i += 200) saida.push({ acao, itens: itens.slice(i, i + 200) }); });
  return saida;
}
export const ignorarNovo = (n) => ({ ops: [resolver(n, '', 'ignorado')] });
export const voltarNovo = (n) => ({ ops: [resolver(n, '', 'novo')] });
// "É este que eu já lancei": só liga os dois.
export const ligarNovo = (n, l) => ({ id: l.id, ops: [{ acao: 'salvar', itens: [{ id: l.id, banco_id: n.id, ...(l.situacao ? { situacao: '' } : {}) }] }, resolver(n, l.id, 'lancado', l.tipo !== 'transferencia')] });
// Saída somada no "Ajuste <mês>" da conta (mesmo lançamento que a planilha usa no modo automático).
export function ajusteDoMes(B, n, titulo = n.titulo) {
  const ym = n.data.slice(0, 7), id = ('aj_' + n.conta).slice(0, 32) + '_' + ym.replace('-', ''), l = B.porId.get(id), parte = titulo + ' ' + paraCampo(n.valor);
  const it = l ? { id, valor: arred(l.valor + n.valor), data: l.data > n.data ? l.data : n.data, obs: (l.obs + ', ' + parte).slice(0, 490) }
    : { id, data: n.data, tipo: 'despesa', descricao: 'Ajuste ' + MESES_LONGOS[+ym.slice(5) - 1], categoria: 'Outros', valor: n.valor, conta: n.conta, obs: 'Saídas: ' + parte };
  return { id, ops: [{ acao: 'salvar', itens: [it] }, resolver(n, id, 'lancado', true)] };
}
export function parecidosNoApp(B, n) {
  const cartao = B.conta.get(n.conta)?.tipo === 'cartao';
  return B.lanc.filter((l) => !l.banco_id && (l.conta === n.conta || (l.tipo === 'transferencia' && l.destino === n.conta)) && Math.abs(diasEntre(l.data, n.data)) <= (cartao ? 40 : 15) && Math.abs(Math.abs(l.valor) - n.valor) <= Math.max(5, n.valor * 0.25))
    .sort((a, b) => Math.abs(Math.abs(a.valor) - n.valor) - Math.abs(Math.abs(b.valor) - n.valor) || Math.abs(diasEntre(a.data, n.data)) - Math.abs(diasEntre(b.data, n.data))).slice(0, 8);
}

/* --------------------------------------------------------------- regras */
// Pedaço da descrição que identifica a loja ou a pessoa: sem CPF, datas e números do fim.
export function trecho(desc) {
  const p = String(desc).split('|').map((s) => s.replace(/\*{2,}[\d.*\-/]+/g, ' ').replace(/\s-\s[A-Z]{2}$/, '').replace(/[\d./-]{4,}/g, ' ').replace(/\s+\d{1,2}\/\d{1,2}$/, '').replace(/\s+/g, ' ').trim()).filter((s) => norm(s).length > 2);
  return (p.at(-1) || String(desc)).slice(0, 60).trim();
}
const limpo = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
export const casaRegra = (r, n) => { const c = limpo(r.contem); return !!c && limpo(n.descricao).includes(c) && (!r.sentido || r.sentido === n.sentido); };
export function regraDe(n, e = {}, contem = trecho(n.descricao)) {
  const x = { ...n, ...e };
  return { id: novoId('r'), contem, sentido: n.sentido, tipo: x.tipo, titulo: x.titulo, categoria: x.categoria || '', destino: x.destino || '', veiculo: x.veiculo || '', acao: 'lancar' };
}
export const iguais = (B, regra, menos) => novosParaConferir(B).filter((n) => n.id !== menos && casaRegra(regra, n));
export const diasSemBuscar = (b, h) => (b.dados_de ? diasEntre(String(b.dados_de).slice(0, 10), h) : 0);
export const desdePadrao = (h) => somaDias(h, 0);
