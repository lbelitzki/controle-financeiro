// Lançar, editar, pagar: tudo na mesma folha.
import { html, pintar, $, brl, hoje, somaDias, somaMes, somaMesData, noMes, nomeMes, dataCurta, dataOk, arred, novoId, norm, paraCampo, plural } from '../util.js';
import { icone } from '../icones.js';
import { E, preferir } from '../estado.js';
import * as R from '../regras.js';
import { diferenca } from '../fila.js';
import { veiculosAtivos } from '../veiculos.js';
import { folha, fecharFolha, comuns, aviso, falha, fazer, confirmar, escolher, fichas, campo, texto, lista, chave, pe, opcoesContas, valorDe, mostrarFichaAtiva } from '../ui.js';

const TIPOS = [['despesa', 'Gasto', '', 'sai'], ['entrada', 'Entrada', '', 'entra'], ['abastecer', 'Abastecer', '', 'bomba'], ['manutencao', 'Veículo', '', 'chave'], ['transferencia', 'Transferir', '', 'troca'], ['pagamento', 'Pagar fatura', '', 'cartao']];
export const tiposDeLancamento = (atual) => fichas('tipo', TIPOS, atual, { a: 'tipo' });
const contaPadrao = (cartoesTambem = true) => { const B = E.B, u = B.conta.get(cartoesTambem ? E.ui.conta : E.ui.contaEntrada); return (u && R.ativo(u) && (cartoesTambem || u.tipo !== 'cartao') ? u : cartoesTambem ? [...R.cartoes(B), ...R.contasCorrentes(B)][0] : R.contasCorrentes(B)[0])?.id || ''; };

// Campos de data com atalhos. `k` = nome do campo.
export const quandoFoi = (F, k = 'data', rotulo = 'Data') => html`<div class="campo"><span>${rotulo}</span><div class="lado-a-lado"><input id="f-${k}" type="date" value="${F[k]}" data-m="campo" aria-label="${rotulo}"><button type="button" class="ficha" aria-pressed="${F[k] === hoje()}" data-a="dia" data-k="${k}" data-id="${hoje()}">Hoje</button><button type="button" class="ficha" aria-pressed="${F[k] === somaDias(hoje(), -1)}" data-a="dia" data-k="${k}" data-id="${somaDias(hoje(), -1)}">Ontem</button></div></div>`;
export const valorao = (F, rotulo = 'Valor', k = 'valor') => html`<label class="valorao"><span>${rotulo}</span><span class="v-linha"><em>R$</em><input id="f-${k}" inputmode="decimal" enterkeyhint="done" placeholder="0,00" value="${F[k] ?? ''}" data-i="campo" maxlength="14" autocomplete="off"></span></label>`;
export function categoriasFichas(F, tipo, k = 'categoria') {
  const cs = R.categoriasMaisUsadas(E.B, tipo), i = cs.findIndex((c) => c.nome === F[k]), vis = F.todasCats ? cs : i > 7 ? [...cs.slice(0, 7), cs[i]] : cs.slice(0, 8);
  return html`<div class="campo"><span>Categoria</span><div class="cats">${vis.map((c) => html`<button type="button" class="ficha" aria-pressed="${c.nome === F[k]}" data-a="ficha" data-k="${k}" data-id="${c.nome}"><em>${c.icone}</em>${c.nome}</button>`)}${cs.length > 8 ? html`<button type="button" class="ficha mais" data-a="ficha" data-k="todasCats" data-id="${F.todasCats ? '' : '1'}">${F.todasCats ? 'Menos' : `Todas (${cs.length})`}</button>` : ''}</div></div>`;
}
export const pagoCom = (F, o = {}, rotulo = 'Pago com') => html`<div class="campo"><span>${rotulo}</span>${fichas('conta', opcoesContas(E.B, o), F.conta)}</div>`;

/* --------------------------------------------------- compra parcelada etc. */
export function itensDaDespesa(F, base) { // gera uma linha por parcela ou por mês
  const B = E.B, valor = valorDe(F.valor), cartao = R.ehCartao(B, F.conta), n = Math.max(2, +F.parcelas || 2), f0 = cartao ? F.fatura || R.faturaDaCompra(B.conta.get(F.conta), F.data) : '';
  const um = { id: novoId('l'), data: F.data, tipo: 'despesa', valor, conta: F.conta, fatura: f0, ...base };
  if (F.modo === 'parcelado') {
    const total = F.valorE === 'parcela' ? arred(valor * n) : valor, p = Math.floor(total / n * 100 + 1e-6) / 100, grupo = novoId('g');
    return Array.from({ length: n }, (_, i) => ({ ...um, id: novoId('l'), valor: i === n - 1 ? arred(total - p * (n - 1)) : p, parcela: i + 1, parcelas: n, grupo, ...(cartao ? { fatura: somaMes(f0, i) } : { data: somaMesData(F.data, i) }) }));
  }
  if (F.modo === 'mensal') { const grupo = novoId('g'); return Array.from({ length: 13 }, (_, i) => ({ ...um, id: novoId('l'), data: somaMesData(F.data, i), fatura: cartao ? somaMes(f0, i) : '', grupo, repete: 'mensal' })); }
  if (F.pendente && !cartao) um.situacao = 'pendente';
  return [um];
}
export function dicaDaDespesa(F) {
  const B = E.B, c = B.conta.get(F.conta), v = valorDe(F.valor), n = Math.max(2, +F.parcelas || 2); if (!c || !dataOk(F.data)) return '';
  const cartao = c.tipo === 'cartao', f0 = cartao ? F.fatura || R.faturaDaCompra(c, F.data) : '';
  if (F.modo === 'parcelado') { const p = F.valorE === 'parcela' ? v : v / n; return html`${n}x de <b class="v">${v ? brl(p) : '—'}</b>${F.valorE === 'parcela' && v ? html`, total <b class="v">${brl(v * n)}</b>` : ''} · ${cartao ? `faturas de ${nomeMes(f0)} a ${nomeMes(somaMes(f0, n - 1))}` : `de ${dataCurta(F.data)} a ${dataCurta(somaMesData(F.data, n - 1))}`}`; }
  if (F.modo === 'mensal') return `Todo dia ${+F.data.slice(8)}. Ficam lançados os próximos 12 meses, e a lista se renova sozinha.`;
  if (cartao) return html`Entra na fatura de <b>${nomeMes(f0, true)}</b>, que vence ${dataCurta(R.datasDaFatura(c, f0).venc)}`;
  if (F.data > hoje()) return html`Fica em "a pagar" e sai do saldo em <b>${dataCurta(F.data)}</b>`;
  return F.pendente ? 'Fica em "a pagar" e não sai do saldo até você marcar como pago' : '';
}
export const comoFoi = (F) => html`<div class="campo"><span>Como</span>${fichas('modo', [['vista', 'À vista'], ['parcelado', 'Parcelado'], ['mensal', 'Todo mês', '', 'repetir']], F.modo || 'vista', { rola: false })}</div>
  ${F.modo === 'parcelado' ? html`<div class="dois">${campo('Parcelas', lista('f-parcelas', Array.from({ length: 59 }, (_, i) => [i + 2, i + 2 + 'x']), F.parcelas || 2))}${campo('O valor digitado é', lista('f-valorE', [['total', 'o total'], ['parcela', 'de cada parcela']], F.valorE || 'total'))}</div>` : ''}`;
const maisDetalhes = (F, extra = '') => { const vs = veiculosAtivos(E.B); return html`<details class="mais-campos" ${F.obs || F.veiculo || F.fatura || F.abertos ? html`open` : ''}><summary>Mais detalhes</summary>
  ${vs.length ? html`<div class="campo"><span>Gasto de qual veículo?</span>${fichas('veiculo', [['', 'Nenhum'], ...vs.map((v) => [v.id, v.nome, '', v.tipo === 'moto' ? 'moto' : 'carro'])], F.veiculo || '')}</div>` : ''}${extra}
  ${campo('Observação', texto('f-obs', F.obs, { max: 400 }))}</details>`; };

/* ------------------------------------------------------------------- novo */
export function novo(tipo = 'despesa', ini = {}) {
  if (tipo === 'abastecer') return comuns.abastecer(ini); if (tipo === 'manutencao') return comuns.manutencao(ini);
  const B = E.B, F = { tipo, valor: '', descricao: '', categoria: '', data: hoje(), modo: 'vista', parcelas: 2, valorE: 'total', veiculo: '', obs: '', ...ini };
  const arrumar = () => {
    if (F.tipo === 'pagamento') { prepararPagamento(F); return; }
    if (F.tipo !== 'despesa' && R.ehCartao(B, F.conta)) F.conta = '';
    if (!F.conta) F.conta = contaPadrao(F.tipo === 'despesa');
    if (F.tipo === 'transferencia' && (F.destino === undefined || F.destino === F.conta)) F.destino = R.contasCorrentes(B).find((c) => c.id !== F.conta)?.id || '';
  };
  arrumar();
  const corpos = {
    despesa: () => html`${valorao(F)}<label class="campo"><span>O que foi</span><input id="f-descricao" value="${F.descricao}" placeholder="Mercado, farmácia…" data-i="campo" maxlength="120" autocomplete="off" autocapitalize="sentences"></label><div id="f-sugere">${sugere(F)}</div>
      ${categoriasFichas(F, 'despesa')}${pagoCom(F)}${quandoFoi(F, 'data', !R.ehCartao(B, F.conta) && F.modo !== 'vista' ? 'Primeiro vencimento' : 'Data')}${comoFoi(F)}
      ${F.modo === 'vista' && !R.ehCartao(B, F.conta) && F.data <= hoje() ? chave('pendente', F.pendente, 'Ainda vou pagar') : ''}<p class="dica" id="f-dica">${dicaDaDespesa(F)}</p>
      ${maisDetalhes(F, R.ehCartao(B, F.conta) && dataOk(F.data) ? campo('Fatura', faturaLista(F)) : '')}`,
    entrada: () => html`${valorao(F)}<label class="campo"><span>De onde veio</span><input id="f-descricao" value="${F.descricao}" placeholder="Salário, cliente…" data-i="campo" maxlength="120" autocomplete="off"></label><div id="f-sugere">${sugere(F)}</div>${categoriasFichas(F, 'entrada')}${pagoCom(F, { cartoes: false }, 'Entrou em')}${quandoFoi(F)}${campo('Observação', texto('f-obs', F.obs, { max: 400 }))}`,
    transferencia: () => html`${valorao(F)}<div class="campo"><span>Sai de</span>${fichas('conta', opcoesContas(B, { cartoes: false }), F.conta)}</div><div class="campo"><span>Vai para</span>${fichas('destino', [...opcoesContas(B, { cartoes: false }).filter(([id]) => id !== F.conta), ['', 'Fora do app']], F.destino)}</div>${quandoFoi(F)}${campo('Descrição', texto('f-descricao', F.descricao, { ph: 'Opcional' }))}<p class="dica">Não conta como gasto nem como entrada.</p>`,
    pagamento: () => corpoPagamento(F)
  };
  const f = folha({
    titulo: () => (F.tipo === 'pagamento' ? 'Pagar fatura' : 'Novo lançamento'),
    corpo: () => html`<div class="folha-corpo">${ini.semTipos ? '' : tiposDeLancamento(F.tipo)}${corpos[F.tipo]()}</div>${pe(F.tipo === 'pagamento' ? 'Registrar pagamento' : 'Salvar', F.tipo === 'despesa' ? html`<button type="button" class="btn leve" data-a="outro">Salvar e novo</button>` : '')}`,
    depois: mostrarFichaAtiva,
    acoes: {
      ...basicas(F, () => f, arrumar), sugestao: (el) => usarSugestao(F, el, f), virar: (el) => { F[el.dataset.id] = !F[el.dataset.id]; f.desenhar(); },
      tipo: (el) => { const t = el.dataset.id; if (t === 'abastecer' || t === 'manutencao') return comuns[t]({ data: F.data, valor: F.valor, local: F.descricao }); F.tipo = t; F.categoria = ''; if (t === 'pagamento') F.valor = ''; arrumar(); f.desenhar(); focar(f); },
      enviar: () => salvar(false), outro: () => salvar(true)
    }
  });
  focar(f);
  function salvar(outro) {
    let itens; try { itens = montarItens(F); } catch (e) { return falha(e); }
    if (!fazer(itens.length > 1 ? (F.modo === 'mensal' ? 'Conta fixa criada' : `${itens.length} parcelas lançadas`) : F.tipo === 'pagamento' ? 'Pagamento registrado' : 'Lançado', { acao: 'salvar', itens }, ...(ini.junto?.(itens[0].id) || []))) return;
    if (F.tipo === 'despesa') preferir({ conta: F.conta }); if (F.tipo === 'entrada') preferir({ contaEntrada: F.conta });
    if (outro) { Object.assign(F, { valor: '', descricao: '', categoria: '', obs: '', modo: 'vista', pendente: false, fatura: '', veiculo: '' }); f.desenhar(); focar(f); } else f.fechar();
  }
}
const focar = (f) => { const v = $('#f-valor', f.el); if (v && !v.value) v.focus({ preventScroll: true }); };
const faturaLista = (F) => { const auto = R.faturaDaCompra(E.B.conta.get(F.conta), F.data); return lista('f-fatura', [-1, 0, 1, 2].map((k) => [k ? somaMes(auto, k) : '', nomeMes(somaMes(auto, k), true) + (k ? '' : ' (automático)')]), F.fatura || ''); };

// Ações de campo iguais em todas as folhas de lançamento.
export function basicas(F, folhaDe, arrumar = () => {}) {
  const partes = () => { const f = folhaDe(), s = $('#f-sugere', f.el), d = $('#f-dica', f.el); if (s) pintar(s, sugere(F)); if (d) pintar(d, dicaDaDespesa(F)); };
  return {
    campo: (el, ev) => { const k = el.id.slice(2); F[k] = el.value; if (ev.type === 'change') { if (k === 'data') F.fatura = ''; arrumar(k); folhaDe().desenhar(); } else partes(k); },
    ficha: (el) => { const k = el.dataset.k; F[k] = el.dataset.id; if (k === 'conta') F.fatura = ''; if (k === 'veiculo') F.abertos = true; arrumar(k); folhaDe().desenhar(); },
    dia: (el) => { F[el.dataset.k] = el.dataset.id; F.fatura = ''; arrumar('data'); folhaDe().desenhar(); }
  };
}
function sugere(F) {
  if (F.id || (F.descricao || '').trim().length < 2) return '';
  const l = R.sugestoes(E.B, F.descricao, F.tipo === 'entrada' ? 'entrada' : 'despesa', 4).filter((x) => norm(x.descricao) !== norm(F.descricao) || !F.categoria);
  return l.length ? html`<div class="sugestoes">${l.map((x) => html`<button type="button" class="sugestao" data-a="sugestao" data-id="${x.id}"><b>${x.descricao}</b><small>${[x.categoria, E.B.conta.get(x.conta)?.nome].filter(Boolean).join(' · ')} · <span class="v">${brl(x.valor)}</span></small></button>`)}</div>` : '';
}
function usarSugestao(F, el, f) {
  const l = E.B.porId.get(el.dataset.id); if (!l) return;
  F.descricao = l.descricao; F.categoria = l.categoria; const c = E.B.conta.get(l.conta); if (c && R.ativo(c)) F.conta = l.conta; if (l.veiculo) F.veiculo = l.veiculo;
  F.fatura = ''; f.desenhar(); focar(f);
}
function montarItens(F) {
  const B = E.B, valor = valorDe(F.valor);
  if (!(valor > 0)) throw new Error('Digite o valor'); if (!dataOk(F.data)) throw new Error('Confira a data');
  const obs = (F.obs || '').trim(), desc = (F.descricao || '').trim();
  if (F.tipo === 'despesa') { if (!F.conta) throw new Error('Escolha com o que foi pago'); if (!F.categoria) throw new Error('Escolha uma categoria'); return itensDaDespesa(F, { descricao: desc || F.categoria, categoria: F.categoria, veiculo: F.veiculo || '', obs }); }
  if (F.tipo === 'entrada') { if (!F.categoria) throw new Error('Escolha uma categoria'); return [{ id: novoId('l'), data: F.data, tipo: 'entrada', valor, conta: F.conta, descricao: desc || F.categoria, categoria: F.categoria, origem: desc, obs }]; }
  if (F.tipo === 'transferencia') { if (!F.conta || F.conta === F.destino) throw new Error('Escolha duas contas diferentes'); return [{ id: novoId('l'), data: F.data, tipo: 'transferencia', valor, conta: F.conta, destino: F.destino || '', descricao: desc || 'Transferência', obs }]; }
  if (!F.fatura) throw new Error('Escolha a fatura'); if (!F.conta) throw new Error('De qual conta saiu?');
  return [{ id: novoId('l'), data: F.data, tipo: 'pagamento', valor, conta: F.conta, destino: F.cartao, fatura: F.fatura, descricao: `Pagamento fatura ${B.conta.get(F.cartao).nome} ${nomeMes(F.fatura)}`, categoria: 'Pagamento de fatura', obs }];
}

/* ----------------------------------------------------------- pagar fatura */
function prepararPagamento(F) {
  const B = E.B, todas = R.cartoes(B).flatMap((c) => R.faturasDoCartao(B, c.id).filter((x) => x.restante > 0.004)).sort((a, b) => a.venc.localeCompare(b.venc));
  if (!F.cartao) F.cartao = todas[0]?.conta.id || R.cartoes(B)[0]?.id || '';
  const dele = todas.filter((x) => x.conta.id === F.cartao); F.opcoes = dele.slice(0, 4);
  if (!dele.some((x) => x.ym === F.fatura)) { F.fatura = dele[0]?.ym || ''; F.valor = ''; }
  const fat = dele.find((x) => x.ym === F.fatura); if (fat && !F.valor) F.valor = paraCampo(fat.restante);
  const c = B.conta.get(F.cartao), ult = B.lanc.filter((l) => l.tipo === 'pagamento' && l.destino === F.cartao).at(-1);
  if (F.contaDe !== F.cartao) { F.contaDe = F.cartao; F.conta = c?.conta_pagamento || ult?.conta || R.contasCorrentes(B)[0]?.id || ''; }
}
const corpoPagamento = (F) => html`<div class="campo"><span>Cartão</span>${fichas('cartao', opcoesContas(E.B, { contas: false }), F.cartao)}</div>
  ${F.opcoes.length ? html`<div class="campo"><span>Fatura</span>${fichas('fatura', F.opcoes.map((x) => [x.ym, `${nomeMes(x.ym)} · ${brl(x.restante)}`]), F.fatura)}</div>${valorao(F, 'Valor pago')}${pagoCom(F, { cartoes: false }, 'Pago pela conta')}${quandoFoi(F)}` : html`<p class="vazio">Este cartão não tem fatura em aberto.</p>`}`;

/* ----------------------------------------------------------------- paguei */
// Confirma uma conta que estava prevista: pergunta só o que pode ter mudado.
export function paguei(id) {
  const l = E.B.porId.get(id); if (!l) return;
  const F = { valor: paraCampo(l.valor), data: l.data > hoje() ? hoje() : l.data, conta: l.conta };
  const f = folha({ titulo: l.descricao || l.categoria, classe: 'pequena', corpo: () => html`<div class="folha-corpo">${valorao(F, 'Quanto foi')}${quandoFoi(F, 'data', 'Quando pagou')}${pagoCom(F, { cartoes: false }, 'Saiu da conta')}</div>${pe('Marcar como pago')}`, depois: mostrarFichaAtiva,
    acoes: { ...basicas(F, () => f), enviar: () => { const v = valorDe(F.valor); if (!(v > 0)) return aviso('Digite o valor', { erro: true }); if (!dataOk(F.data)) return aviso('Confira a data', { erro: true });
      if (fazer('Pago', { acao: 'salvar', itens: [{ id, valor: v, data: F.data, conta: F.conta, situacao: '' }] })) f.fechar(); } } });
}

/* ----------------------------------------------------------------- editar */
const QUAIS = { este: 'Só este', proximos: 'Este e os próximos', todos: 'Todos' };
export function editar(id) {
  const B = E.B, l = B.porId.get(id); if (!l) return;
  const grupo = l.grupo ? B.grupos.get(l.grupo).filter((x) => x.id !== l.id) : [], ordem = (x) => (R.ehCartao(B, x.conta) ? x.comp : x.data), proximos = grupo.filter((x) => ordem(x) > ordem(l)), estorno = l.tipo === 'despesa' && l.valor < 0;
  const F = { ...l, valor: paraCampo(Math.abs(l.valor)), pendente: l.situacao === 'pendente', quais: l.repete === 'mensal' && proximos.length ? 'proximos' : grupo.length ? 'todos' : 'este' };
  const reg = B.registros.find((r) => r.lancamento === l.id || (l.grupo && l.repete !== 'mensal' && B.porId.get(r.lancamento)?.grupo === l.grupo)), cartao = () => R.ehCartao(B, F.conta), entrada = l.tipo === 'entrada';
  const titulo = { despesa: estorno ? 'Estorno' : 'Gasto', entrada: 'Entrada', pagamento: 'Pagamento de fatura', transferencia: 'Transferência' }[l.tipo];
  const f = folha({
    titulo: titulo + (l.parcelas > 1 && l.repete !== 'mensal' ? ` · ${l.parcela} de ${l.parcelas}` : l.repete === 'mensal' ? ' · todo mês' : ''),
    corpo: () => html`<div class="folha-corpo">${valorao(F)}${campo(entrada ? 'De onde veio' : 'Descrição', texto('f-descricao', F.descricao))}
      ${l.tipo === 'despesa' || entrada ? categoriasFichas(F, entrada ? 'entrada' : 'despesa') : ''}
      ${l.tipo === 'transferencia' ? html`<div class="campo"><span>Sai de</span>${fichas('conta', opcoesContas(B, { cartoes: false }), F.conta)}</div><div class="campo"><span>Vai para</span>${fichas('destino', [...opcoesContas(B, { cartoes: false }).filter(([x]) => x !== F.conta), ['', 'Fora do app']], F.destino)}</div>` : pagoCom(F, { cartoes: l.tipo === 'despesa' }, entrada ? 'Entrou em' : 'Pago com')}
      ${quandoFoi(F)}${(l.tipo === 'despesa' && cartao()) || l.tipo === 'pagamento' ? campo('Fatura (mês em que vence)', html`<input id="f-fatura" type="month" value="${F.fatura || (l.tipo === 'despesa' ? R.faturaDaCompra(B.conta.get(F.conta), F.data) : '')}" data-m="campo">`) : ''}
      ${l.tipo === 'despesa' && !cartao() ? chave('pendente', F.pendente, 'Ainda vou pagar', F.data > hoje() ? 'Com data futura já fica em "a pagar"' : '') : ''}
      ${grupo.length ? html`<div class="campo"><span>Mudar</span>${fichas('quais', Object.entries(QUAIS).filter(([k]) => k !== 'proximos' || proximos.length), F.quais, { rola: false })}<small>${l.repete === 'mensal' ? 'Descrição, categoria, conta, valor e dia do mês' : 'Descrição, categoria, conta e veículo. O valor muda só nesta parcela'}</small></div>` : ''}
      ${l.tipo === 'despesa' ? maisDetalhes(F) : campo('Observação', texto('f-obs', F.obs, { max: 400 }))}
      ${l.tipo === 'despesa' && l.veiculo ? html`<button type="button" class="btn leve largo" data-a="detalhe">${icone(reg ? 'olho' : 'bomba')}${reg ? 'Ver detalhes do veículo' : /combust/i.test(l.categoria) ? 'Completar litros e km' : 'Completar serviço e km'}</button>` : ''}
      <p class="rodape-info">${[l.autor && 'por ' + l.autor, l.criado_em && 'em ' + dataCurta(String(l.criado_em).slice(0, 10)), l.banco_id && 'conferido com o banco'].filter(Boolean).join(' · ')}</p></div>
      <footer class="folha-pe"><button type="button" class="btn perigo-leve so-icone" data-a="excluir" aria-label="Excluir">${icone('lixeira')}</button><button type="button" class="btn leve" data-a="duplicar">Repetir hoje</button><button type="submit" class="btn">Salvar</button></footer>`,
    depois: mostrarFichaAtiva,
    acoes: {
      ...basicas(F, () => f, (k) => { if (k === 'conta') F.fatura = cartao() ? R.faturaDaCompra(B.conta.get(F.conta), F.data) : ''; }), virar: () => { F.pendente = !F.pendente; f.desenhar(); },
      detalhe: () => (reg ? comuns.registro({ dataset: { id: reg.id } }) : /combust/i.test(l.categoria) ? comuns.abastecer({ lancamento: l.id }) : comuns.manutencao({ lancamento: l.id })),
      duplicar: () => novo(l.tipo === 'pagamento' ? 'despesa' : l.tipo, { valor: F.valor, descricao: F.descricao, categoria: F.categoria, conta: F.conta, destino: F.destino, veiculo: F.veiculo }),
      excluir: () => excluir(l, proximos, grupo),
      enviar: () => { try { salvar(); } catch (e) { falha(e); } }
    }
  });
  function salvar() {
    const v = valorDe(F.valor); if (!(v > 0)) throw new Error('Digite o valor'); if (!dataOk(F.data)) throw new Error('Confira a data');
    const novoL = { id: l.id, valor: estorno ? -v : v, descricao: F.descricao.trim(), categoria: F.categoria, conta: F.conta, destino: F.destino, data: F.data, obs: F.obs.trim(), veiculo: F.veiculo || '', situacao: F.pendente && l.tipo === 'despesa' && !cartao() ? 'pendente' : '' };
    if (l.tipo === 'pagamento') novoL.fatura = F.fatura; else if (l.tipo === 'despesa') novoL.fatura = cartao() ? F.fatura || R.faturaDaCompra(B.conta.get(F.conta), F.data) : '';
    if (entrada) novoL.origem = novoL.descricao;
    const muda = diferenca(l, novoL), itens = muda ? [muda] : [], alvo = F.quais === 'proximos' ? proximos : F.quais === 'todos' ? grupo : [], dia = +F.data.slice(8);
    if (muda) alvo.forEach((x) => {
      const p = {}; ['descricao', 'categoria', 'conta', 'veiculo'].forEach((k) => { if (muda[k] !== undefined) p[k] = muda[k]; });
      if (l.repete === 'mensal') { if (muda.valor !== undefined) p.valor = muda.valor; if (muda.data && dia !== +l.data.slice(8)) p.data = noMes(x.data.slice(0, 7), dia); }
      if (p.conta !== undefined) p.fatura = cartao() ? x.fatura || somaMes(novoL.fatura, l.repete === 'mensal' ? mesesEntre(l.data, x.data) : x.parcela - l.parcela) : '';
      const d = diferenca(x, { id: x.id, ...p }); if (d) itens.push(d);
    });
    if (!itens.length) return f.fechar();
    const ops = [{ acao: 'salvar', itens }];
    if (reg && muda && reg.lancamento === l.id && !(l.parcelas > 1)) { const r = diferenca(reg, { id: reg.id, ...(muda.valor !== undefined ? { valor: v } : {}), ...(muda.data ? { data: F.data } : {}), ...(muda.veiculo ? { veiculo: F.veiculo } : {}) }); if (r) ops.push({ acao: 'salvarRegistros', itens: [r] }); }
    if (fazer(itens.length > 1 ? `${itens.length} lançamentos alterados` : 'Alterado', ...ops)) f.fechar();
  }
}
const mesesEntre = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
async function excluir(l, proximos, grupo) {
  let alvo = [l];
  if (grupo.length) {
    const q = await escolher({ titulo: 'Excluir', texto: l.descricao, opcoes: [{ v: 'este', nome: l.repete === 'mensal' ? 'Só este mês' : `Só a parcela ${l.parcela}` }, ...(proximos.length ? [{ v: 'proximos', nome: l.repete === 'mensal' ? 'Este e os próximos (encerrar a conta fixa)' : 'Esta e as próximas', sub: plural(proximos.length + 1, 'lançamento', 'lançamentos') }] : []), ...(grupo.length > proximos.length ? [{ v: 'todos', nome: 'Todos', sub: plural(grupo.length + 1, 'lançamento', 'lançamentos'), perigo: true }] : [])] });
    if (!q) return; alvo = q === 'este' ? [l] : [l, ...(q === 'todos' ? grupo : proximos)];
  } else if (!(await confirmar({ titulo: 'Excluir este lançamento?', texto: `${l.descricao || l.categoria}, ${brl(l.valor)}. Ele vai para a aba Lixeira da planilha.`, sim: 'Excluir', perigo: true }))) return;
  const regs = E.B.registros.filter((r) => alvo.some((x) => x.id === r.lancamento)), dobanco = E.B.novos.filter((n) => n.situacao === 'lancado' && alvo.some((x) => x.id === n.lancamento));
  if (fazer(alvo.length > 1 ? `${alvo.length} lançamentos excluídos` : 'Excluído', { acao: 'excluir', ids: alvo.map((x) => x.id) }, regs.length && { acao: 'salvarRegistros', itens: regs.map((r) => ({ id: r.id, lancamento: '' })) },
    dobanco.length && { acao: 'resolverNovos', itens: dobanco.map((n) => ({ id: n.id, situacao: 'ignorado', lancamento: '' })) })) fecharFolha();
}

comuns.novo = (el) => novo(el?.dataset?.id || 'despesa');
comuns.lanc = (el) => editar(el.dataset.id);
comuns.paguei = (el) => paguei(el.dataset.id);
comuns.pagarFatura = (el) => { const [cartao, fatura] = el.dataset.id.split('|'); novo('pagamento', { cartao, fatura, semTipos: true }); };
