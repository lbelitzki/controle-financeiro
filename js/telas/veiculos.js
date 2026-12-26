import { html, pintar, $, brl, hoje, mesAtual, somaMes, inteiro, dec, dataCurta, dataBr, MESES, nomeMes, novoId, norm, arred, paraCampo, plural, pct, dataOk, quando, diasEntre } from '../util.js';
import { icone } from '../icones.js';
import { E, enviarComVolta, preferir } from '../estado.js';
import * as R from '../regras.js';
import * as V from '../veiculos.js';
import { diferenca } from '../fila.js';
import { textoRevisao } from '../resumo.js';
import { colunas, linha, barras, medidor } from '../graficos.js';
import { comuns, folha, aviso, avisoComVolta, falha, fazer, confirmar, escolher, fichas, campo, texto, numeroCampo, chave, pe, opcoesContas, valorDe, mostrarFichaAtiva, secao, vazio, din, abas, selo, baixar, linhaAcao, valorao, quandoFoi, pagoCom, basicas, itensDaDespesa, dicaDaDespesa, comoFoi, tiposDeLancamento } from './pecas_veiculos.js';

const figura = (v) => icone(v.tipo === 'moto' ? 'moto' : 'carro');
const TOM = { vencida: 'ruim', perto: 'atencao', ok: 'bom', sem_base: '' }, NOME = { vencida: 'vencida', perto: 'chegando', ok: 'em dia', sem_base: 'sem data' };
const preco3 = (x) => 'R$ ' + (+x).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

/* ------------------------------------------------------------------ lista */
export const veiculos = {
  titulo: 'Veículos',
  desenhar() {
    const B = E.B, vs = V.veiculosAtivos(B), fora = B.veiculos.filter((v) => !R.ativo(v)), soltos = vs.length ? V.semVeiculo(B) : [];
    if (!vs.length && !fora.length) return html`<div class="cartao apresenta"><span class="figura grande">${icone('carro')}</span><h2>Um histórico para cada veículo</h2><p>Registre abastecimentos com posto, bandeira, litros e km, trocas de óleo, pneus, revisões, IPVA e multas. O app calcula o consumo e avisa quando estiver na hora da próxima revisão.</p><button type="button" class="btn" data-a="editarVeiculo">Cadastrar o primeiro</button></div>`;
    return html`<div class="acoes-topo"><button type="button" class="btn" data-a="abastecerJa">${icone('bomba')}Abastecer</button><button type="button" class="btn leve" data-a="manutencaoJa">${icone('chave')}Outro gasto</button></div>
    ${soltos.length ? html`<button type="button" class="faixa toque" data-a="organizar">${icone('etiqueta')}<p><b>${plural(soltos.length, 'gasto sem veículo', 'gastos sem veículo')}</b> ${brl(soltos.reduce((s, l) => s + l.valor, 0))} em combustível, oficina e pedágio. Toque para dizer de quem é cada um.</p></button>` : ''}
    <div class="cartoes-veiculo">${vs.map((v) => { const x = V.resumo(B, v), od = V.odometro(B, v), r = V.revisoes(B, v).find((k) => k.situacao !== 'sem_base'); return html`<a class="cartao veiculo" href="#/veiculo/${v.id}"><header><span class="figura">${figura(v)}</span><span class="meio"><b>${v.nome}</b><small>${[[v.marca, v.modelo].filter(Boolean).join(' '), v.ano, v.placa].filter(Boolean).join(' · ')}</small></span></header>
      <div class="quadro"><div><span>Km</span><b>${od.km ? inteiro(od.km) : '—'}</b></div><div><span>Consumo</span><b>${x.kml ? dec(x.kml) + ' km/L' : '—'}</b></div><div><span>Este mês</span><b>${din(x.mes)}</b></div></div>${r ? html`<p class="rev">${selo(TOM[r.situacao], NOME[r.situacao])}<span>${r.nome}: ${textoRevisao(r)}</span></p>` : ''}</a>`; })}</div>
    <div class="grupo">${linhaAcao('editarVeiculo', 'mais', 'Cadastrar outro veículo')}</div>
    ${fora.length ? secao('Arquivados', html`<div class="grupo">${fora.map((v) => html`<a class="linha" href="#/veiculo/${v.id}"><span class="figura">${figura(v)}</span><span class="meio"><b>${v.nome}</b><small>${v.placa}</small></span>${icone('direita', 'seta')}</a>`)}</div>`) : ''}`;
  },
  acoes: { manutencaoJa: () => comuns.manutencao({}), organizar: () => organizar() }
};

/* ---------------------------------------------------------------- detalhe */
const T = { tipo: '' };
export const veiculo = {
  titulo: ([id]) => V.veiculo(E.B, id)?.nome || 'Veículo', volta: 'veiculos',
  desenhar([id, aba]) {
    const B = E.B, v = V.veiculo(B, id); if (!v) return vazio('Este veículo não existe mais.', html`<a class="btn" href="#/veiculos">Ver veículos</a>`);
    veiculo.v = v; aba = ['historico', 'revisoes'].includes(aba) ? aba : 'resumo'; veiculo.aba = aba;
    const x = V.resumo(B, v), od = V.odometro(B, v), rev = V.revisoes(B, v), ruins = rev.filter((r) => r.situacao === 'vencida').length;
    return html`<section class="heroi veic"><div class="h-topo"><span class="figura">${figura(v)}</span><p class="h-rot">${[[v.marca, v.modelo].filter(Boolean).join(' '), v.ano, v.placa].filter(Boolean).join(' · ') || 'Complete o cadastro'}</p><button type="button" class="redondo" data-a="editarVeiculo" data-id="${v.id}" aria-label="Editar veículo">${icone('lapis')}</button></div>
      <p class="h-valor">${od.km ? inteiro(od.km) : '—'}<small> km</small></p>${od.estimado - od.km > 20 ? html`<p class="h-rot">hoje deve estar perto de ${inteiro(od.estimado)} km</p>` : od.data ? html`<p class="h-rot">informado ${quando(od.data)}</p>` : ''}
      <div class="h-quadro"><div><span>Consumo</span><b>${x.kml ? dec(x.kml) : '—'}<small> km/L</small></b></div><div><span>Custo por km</span><b>${x.custoKm ? din(x.custoKm) : '—'}</b></div><div><span>Em 12 meses</span><b>${din(x.ano)}</b></div></div></section>
    <div class="acoes-topo"><button type="button" class="btn" data-a="abastecerEste">${icone('bomba')}Abastecer</button><button type="button" class="btn leve" data-a="servicoEste">${icone('chave')}Outro gasto</button></div>
    ${abas([['resumo', 'Resumo'], ['historico', 'Histórico'], ['revisoes', ruins ? `Revisões (${ruins})` : 'Revisões']], aba)}${{ resumo: () => abaResumo(v, x), historico: () => abaHistorico(x), revisoes: () => abaRevisoes(v, rev, od) }[aba]()}`;
  },
  acoes: {
    aba: (el) => location.replace(`#/veiculo/${veiculo.v.id}/${el.dataset.id}`), abastecerEste: () => comuns.abastecer({ veiculo: veiculo.v.id }), servicoEste: () => comuns.manutencao({ veiculo: veiculo.v.id }),
    tipo: (el) => { T.tipo = el.dataset.id; comuns.redesenhar(); }, exportar: () => baixar(`${norm(veiculo.v.nome).replace(/\W+/g, '-')}-historico.csv`, V.csv(E.B, veiculo.v)),
    plano: (el) => editarPlano(veiculo.v, E.B.revisoes.find((p) => p.id === el.dataset.id)), planoPronto: () => planoPronto(veiculo.v), feito: (el) => comuns.manutencao({ veiculo: veiculo.v.id, tipo: /óleo do motor/i.test(el.dataset.id) ? 'oleo' : /pneu/i.test(el.dataset.id) ? 'pneu' : 'manutencao', servicos: [el.dataset.id] }),
    precos: () => etanolOuGasolina(veiculo.v), completar: (el) => comuns.abastecer({ lancamento: el.dataset.id })
  }
};
function abaResumo(v, x) {
  const B = E.B, meses = Array.from({ length: 6 }, (_, i) => somaMes(mesAtual(), i - 5)), g = V.gastoPorMes(B, v.id, meses), ts = x.tanques.filter((t) => !t.fora).slice(-10);
  if (!x.historico.length) return vazio('Registre o primeiro abastecimento com o tanque cheio. A partir do segundo o app já calcula o consumo.');
  const falta = x.semDetalhe.length;
  return html`${falta ? html`<button type="button" class="faixa toque" data-a="completar" data-id="${x.semDetalhe[0].l.id}">${icone('bomba')}<p><b>${plural(falta, 'abastecimento sem litros e km', 'abastecimentos sem litros e km')}.</b> Toque para completar o mais recente (${dataCurta(x.semDetalhe[0].data)}, ${brl(x.semDetalhe[0].valor)}).</p></button>` : ''}
    <div class="colunas-pagina"><div>${secao('Gasto por mês', html`<div class="cartao">${colunas({ rotulos: meses.map((m) => MESES[+m.slice(5) - 1]), nomes: meses.map((m) => nomeMes(m, true)), empilhado: true, series: [{ nome: 'Combustível', cor: 'var(--gasto)', valores: g.map((m) => m.combustivel) }, { nome: 'Outros gastos', cor: 'var(--serie2)', valores: g.map((m) => m.resto) }], altura: 160, desc: 'Gasto do veículo por mês' })}</div>`)}
    ${secao('Consumo', html`<div class="cartao">${ts.length > 1 ? linha({ cor: 'var(--saldo)', serie: 'Consumo', pontos: ts.map((t) => ({ rotulo: dataCurta(t.data).slice(0, 6), nome: `${dataBr(t.de.data)} a ${dataBr(t.data)}`, v: t.kml })), fmt: (n) => dec(n) + ' km/L', curto: (n) => dec(n), desdeZero: false, altura: 160, desc: 'Consumo por tanque' }) : html`<p class="vazio">${ts.length ? html`Último tanque: <b>${dec(ts[0].kml)} km/L</b>. O gráfico aparece no próximo.` : 'Encha o tanque duas vezes e informe o km: o consumo aparece aqui.'}</p>`}${x.tanques.some((t) => t.fora) ? html`<p class="nota">Um trecho ficou fora da média porque o consumo não faz sentido. Pode ter faltado registrar um abastecimento.</p>` : ''}</div>`)}
    ${x.porTipo.length ? secao('Para onde foi, em 12 meses', html`<div class="cartao">${barras(x.porTipo.map((t) => ({ nome: t.nome, v: t.v, cor: V.TIPOS[t.tipo].cor, n: t.n })), { dicas: (t) => [['Total', brl(t.v)], ['Vezes', String(t.n)], ['Parte', pct(t.v, x.ano) + '%']] })}</div>`) : ''}</div><div>
    ${x.porBandeira.length ? secao('Por bandeira', tabelaPostos(x.porBandeira)) : ''}${x.porCombustivel.length ? secao('Por combustível', tabelaPostos(x.porCombustivel)) : ''}${x.porPosto.length > 1 ? secao('Por posto', tabelaPostos(x.porPosto.slice(0, 8))) : ''}
    ${v.tipo !== 'moto' || x.porCombustivel.some((c) => V.familia(c.nome) === 'Etanol') ? html`<div class="grupo">${linhaAcao('precos', 'gota', 'Etanol ou gasolina?', 'Compare os preços de hoje')}</div>` : ''}</div></div>`;
}
const tabelaPostos = (ls) => { const bons = ls.filter((l) => l.custoKm > 0 && l.tanques > 1), melhor = bons.length > 1 ? bons.reduce((a, b) => (b.custoKm < a.custoKm ? b : a)) : null; return html`<div class="cartao rolar"><table class="tabela"><thead><tr><th></th><th>Vezes</th><th>Preço</th><th>km/L</th><th>R$/km</th></tr></thead><tbody>${ls.map((l) => html`<tr class="${l === melhor ? 'melhor' : ''}"><th>${l.nome}</th><td>${l.n}</td><td>${preco3(l.preco).slice(3)}</td><td>${l.kml ? dec(l.kml) : '—'}</td><td>${l.custoKm ? dec(l.custoKm, 2) : '—'}</td></tr>`)}</tbody></table>${melhor ? html`<p class="nota">${melhor.nome} rendeu o menor custo por km até agora.</p>` : ''}</div>`; };
const linhaHist = (i) => { const t = V.TIPOS[i.tipo], r = i.r || {}, sub = i.tipo === 'abastecimento' ? [r.litros ? `${dec(r.litros, 2)} ${V.unidade(r.combustivel)}` : 'faltam litros e km', r.combustivel, r.bandeira] : [r.servicos || (r.descricao ? '' : i.l?.categoria), r.local]; return html`<button type="button" class="linha" data-a="${i.r ? 'registro' : i.tipo === 'abastecimento' ? 'completar' : 'lanc'}" data-id="${i.id}"><span class="figura cat" style="--c:${t.cor}">${icone(t.icone)}</span><span class="meio"><b>${r.descricao || (i.tipo === 'abastecimento' ? r.local || i.l?.descricao : '') || (i.r ? t.nome : i.l?.descricao) || t.nome}</b><small>${sub.filter(Boolean).join(' · ')}</small></span><span class="dir">${i.valor ? html`<b class="v">${brl(i.valor).slice(3)}</b>` : ''}<small>${i.km ? inteiro(i.km) + ' km' : dataCurta(i.data)}</small></span></button>`; };
function abaHistorico(x) {
  const tipos = [...new Set(x.historico.map((i) => i.tipo))], ls = x.historico.filter((i) => !T.tipo || i.tipo === T.tipo), g = new Map(); ls.forEach((i) => { const m = i.data.slice(0, 7); g.set(m, [...(g.get(m) || []), i]); });
  if (!x.historico.length) return vazio('Nada registrado ainda.');
  return html`${tipos.length > 1 ? html`<div class="fichas rola" data-rola="vt"><button type="button" class="ficha" aria-pressed="${!T.tipo}" data-a="tipo" data-id="">Tudo</button>${tipos.map((t) => html`<button type="button" class="ficha" aria-pressed="${T.tipo === t}" data-a="tipo" data-id="${t}">${icone(V.TIPOS[t].icone)}${V.TIPOS[t].nome}</button>`)}</div>` : ''}
    ${[...g].map(([m, it]) => html`<h3 class="dia-titulo"><span>${nomeMes(m, true)}</span><span class="v">${brl(it.reduce((s, i) => s + i.valor, 0))}</span></h3><div class="grupo">${it.map(linhaHist)}</div>`)}<div class="grupo">${linhaAcao('exportar', 'exportar', 'Baixar histórico em CSV', 'Abre no Excel ou no Google Planilhas')}</div>`;
}
function abaRevisoes(v, rev, od) {
  return html`${!od.km ? html`<div class="faixa">${icone('velocimetro')}<p>Informe o km no próximo abastecimento para o app calcular as revisões por distância.</p></div>` : ''}
    ${rev.length ? html`<div class="grupo">${rev.map((r) => html`<div class="linha-dupla"><button type="button" class="linha" data-a="${r.id ? 'plano' : 'registro'}" data-id="${r.id || r.avulso.id}"><span class="meio"><b>${r.nome}</b><small>${textoRevisao(r)}${r.previsao && r.situacao === 'ok' && !r.faltaDias ? `, por volta de ${nomeMes(r.previsao.slice(0, 7))}` : ''}</small>${r.situacao !== 'sem_base' ? medidor(Math.min(r.uso, 1), { cor: r.situacao === 'vencida' ? 'var(--ruim)' : r.situacao === 'perto' ? 'var(--atencao)' : 'var(--pri)' }) : ''}<small>${[r.cada_km ? `a cada ${inteiro(r.cada_km)} km` : '', r.cada_meses ? `${r.cada_km ? 'ou' : 'a cada'} ${plural(r.cada_meses, 'mês', 'meses')}` : ''].filter(Boolean).join(' ')}${r.feito.data || r.feito.km ? `${r.cada_km || r.cada_meses ? ' · ' : ''}última: ${[r.feito.data ? dataBr(r.feito.data) : '', r.feito.km ? inteiro(r.feito.km) + ' km' : ''].filter(Boolean).join(', ')}` : ''}</small></span>${selo(TOM[r.situacao], NOME[r.situacao])}</button><button type="button" class="redondo pago" data-a="feito" data-id="${r.nome}" aria-label="Registrar ${r.nome} como feito">${icone('certo')}</button></div>`)}</div>` : html`<p class="intro">Monte o plano de revisões: o app conta os km e os meses e avisa no Início quando estiver chegando.</p>`}
    <div class="grupo">${linhaAcao('planoPronto', 'regra', rev.some((r) => r.id) ? 'Incluir itens comuns' : 'Usar um plano pronto', v.tipo === 'moto' ? 'Óleo, relação, pneus, freios…' : 'Óleo, filtros, correia, freios…')}${linhaAcao('plano', 'mais', 'Criar item')}</div>`;
}

/* --------------------------------------------------------------- cadastro */
comuns.editarVeiculo = (el) => {
  const v = V.veiculo(E.B, el?.dataset?.id), F = v ? { ...v, tanque: v.tanque ? paraCampo(v.tanque, 0) : '', km_inicial: v.km_inicial ? inteiro(v.km_inicial) : '' } : { nome: '', tipo: 'carro', marca: '', modelo: '', ano: '', placa: '', combustivel: 'Gasolina comum', tanque: '', km_inicial: '', obs: '', ativo: 'sim' };
  const placas = V.placasSoltas(E.B).slice(0, 3);
  const f = folha({ titulo: v ? 'Editar veículo' : 'Novo veículo', depois: mostrarFichaAtiva, corpo: () => html`<div class="folha-corpo"><div class="campo"><span>Tipo</span>${fichas('tipo', [['carro', 'Carro', '', 'carro'], ['moto', 'Moto', '', 'moto'], ['outro', 'Outro']], F.tipo, { rola: false })}</div>
      ${campo('Como você chama', texto('f-nome', F.nome, { ph: F.tipo === 'moto' ? 'Moto' : 'Carro da família' }))}<div class="dois">${campo('Marca', texto('f-marca', F.marca))}${campo('Modelo', texto('f-modelo', F.modelo))}</div>
      <div class="dois">${campo('Ano', html`<input id="f-ano" inputmode="numeric" maxlength="4" value="${F.ano}" data-i="campo">`)}${campo('Placa', texto('f-placa', F.placa, { max: 8, extra: html`autocapitalize="characters"` }), 'Pedágios com a placa entram sozinhos')}</div>
      ${!F.placa && placas.length ? html`<div class="campo"><span>Placa que aparece nos seus pedágios</span><div class="fichas">${placas.map((p) => html`<button type="button" class="ficha" data-a="usarPlaca" data-id="${p}">${p}</button>`)}</div></div>` : ''}
      <div class="campo"><span>Combustível de costume</span>${fichas('combustivel', V.COMBUSTIVEIS.map((c) => [c, c]), F.combustivel)}</div>
      <div class="dois">${campo('Km hoje', numeroCampo('f-km_inicial', F.km_inicial, { ph: '0', sufixo: 'km' }))}${campo('Tanque', numeroCampo('f-tanque', F.tanque, { ph: '50', sufixo: 'L' }))}</div>${campo('Observação', texto('f-obs', F.obs, { max: 400, ph: 'Seguro, chassi, apólice…' }))}
      ${v ? html`<div class="grupo">${linhaAcao('arquivar', 'papel', R.ativo(v) ? 'Arquivar' : 'Voltar a usar', R.ativo(v) ? 'Vendeu? O histórico continua guardado' : '')}${linhaAcao('apagar', 'lixeira', 'Excluir cadastro', 'Só se não tiver histórico')}</div>` : ''}</div>${pe()}`,
    acoes: { ...basicas(F, () => f), usarPlaca: (el) => { F.placa = el.dataset.id; f.desenhar(); }, arquivar: () => { gravar({ ativo: R.ativo(v) ? 'não' : 'sim' }); }, apagar: async () => {
        if (E.B.registros.some((r) => r.veiculo === v.id) || E.B.lanc.some((l) => l.veiculo === v.id)) return aviso('Este veículo tem histórico. Arquive em vez de excluir.', { erro: true });
        if (await confirmar({ titulo: `Excluir ${v.nome}?`, sim: 'Excluir', perigo: true })) { if (fazer('Excluído', { acao: 'excluirVeiculos', ids: [v.id] })) location.hash = '#/veiculos'; } },
      enviar: () => { if (!F.nome.trim()) return aviso('Dê um nome ao veículo', { erro: true }); gravar({ nome: F.nome.trim(), tipo: F.tipo, marca: F.marca.trim(), modelo: F.modelo.trim(), ano: F.ano ? +F.ano || '' : '', placa: F.placa.toUpperCase().replace(/[^A-Z0-9]/g, ''), combustivel: F.combustivel, tanque: valorDe(F.tanque) || '', km_inicial: valorDe(F.km_inicial) || '', obs: F.obs.trim() }); } } });
  function gravar(o) { const id = v?.id || novoId('v'), it = v ? diferenca(v, { id, ...o }) : { id, ativo: 'sim', ...o }; if (!it) return f.fechar(); const dela = V.daPlaca(E.B, it.placa).map((l) => ({ id: l.id, veiculo: id })); if (!fazer(dela.length ? `Salvo. ${plural(dela.length, 'gasto com a placa entrou', 'gastos com a placa entraram')} no histórico` : 'Salvo', { acao: 'salvarVeiculos', itens: [it] }, ...emLotes(dela))) return; f.fechar(); if (!v) location.hash = '#/veiculo/' + id; }
};

/* ---------------------------------------------------------- abastecimento */
const kmOk = (F) => { const v = V.veiculo(E.B, F.veiculo), km = valorDe(F.km), r = V.registrosDo(E.B, v.id).filter((x) => x.km > 0 && x.id !== F.id), antes = r.filter((x) => x.data <= F.data).at(-1), depois = r.find((x) => x.data > F.data); return km && antes && km < antes.km ? `Menor que o último registrado (${inteiro(antes.km)} km em ${dataBr(antes.data)}).` : km && depois && km > depois.km ? `Maior que um registro mais novo (${inteiro(depois.km)} km em ${dataBr(depois.data)}).` : antes ? `Último: ${inteiro(antes.km)} km, ${quando(antes.data)}${km ? ` · rodou ${inteiro(km - antes.km)} km` : ''}` : ''; };
const pagamento = (F, l) => (l ? html`<p class="dica">Ligado ao gasto de ${brl(l.valor)}${l.parcelas > 1 ? ` (${l.parcelas}x)` : ''} em ${dataCurta(l.data)}, ${E.B.conta.get(l.conta)?.nome || ''}.</p>` : html`${chave('semGasto', F.semGasto, 'Só guardar no histórico', 'Não cria gasto: use se já lançou de outro jeito')}${F.semGasto ? '' : html`${pagoCom(F)}${comoFoi(F)}<p class="dica" id="f-dica">${dicaDaDespesa(F)}</p>`}`);
const inicial = (o) => { const B = E.B, vs = V.veiculosAtivos(B), l = o.lancamento && B.porId.get(o.lancamento), u = V.veiculo(B, E.ui.veiculo); return { l, F: { data: hoje(), modo: 'vista', parcelas: 2, valorE: 'total', conta: B.conta.has(E.ui.conta) ? E.ui.conta : opcoesContas(B)[0]?.[0] || '', veiculo: (u && R.ativo(u) ? u : vs[0])?.id || '', obs: '', ...o, ...(l ? { data: l.data, veiculo: l.veiculo || o.veiculo || (u || vs[0])?.id } : {}) } }; };
const precisaVeiculo = () => { if (V.veiculosAtivos(E.B).length) return false; aviso('Cadastre o veículo primeiro'); comuns.editarVeiculo(); return true; };
const qualVeiculo = (F) => { const vs = V.veiculosAtivos(E.B); return vs.length > 1 || !vs.some((v) => v.id === F.veiculo) ? html`<div class="campo"><span>Veículo</span>${fichas('veiculo', vs.map((v) => [v.id, v.nome, '', v.tipo === 'moto' ? 'moto' : 'carro']), F.veiculo)}</div>` : ''; };

comuns.abastecer = (o = {}) => {
  if (precisaVeiculo()) return; const B = E.B, reg = o.registro, { l, F } = inicial(o), postos = V.postos(B), ult = (id) => V.registrosDo(B, id).filter((r) => r.tipo === 'abastecimento').at(-1);
  if (reg) Object.assign(F, { id: reg.id, veiculo: reg.veiculo, data: reg.data, km: reg.km ? inteiro(reg.km) : '', litros: paraCampo(reg.litros || '', 3).replace(/0$/, ''), preco: reg.preco_litro ? paraCampo(reg.preco_litro, 3).replace(/0$/, '') : '', total: reg.valor ? paraCampo(reg.valor) : '', combustivel: reg.combustivel, bandeira: reg.bandeira, local: reg.local, cheio: reg.tanque_cheio === 'sim', obs: reg.obs });
  else { const u = ult(F.veiculo), v = V.veiculo(B, F.veiculo), p = l && postos.find((x) => norm(x.nome) === norm(l.descricao)); Object.assign(F, { km: '', litros: '', preco: '', total: l ? paraCampo(l.valor) : F.valor || '', combustivel: u?.combustivel || v.combustivel || 'Gasolina comum', local: l && !/^combust/i.test(l.descricao) ? l.descricao : F.local || '', cheio: true }); F.bandeira = p?.bandeira || V.bandeiraPeloNome(F.local) || ''; }
  const ordem = F.total ? ['total'] : []; let calc = '';
  const contas = () => { const r = V.completarLitros({ litros: valorDe(F.litros), preco: valorDe(F.preco), total: valorDe(F.total) }, ordem); calc = r.calculado; if (calc) F[calc] = paraCampo(r[calc], calc === 'total' ? 2 : 3).replace(/(,\d\d)0$/, '$1'); };
  const f = folha({ titulo: reg ? 'Abastecimento' : l ? 'Completar abastecimento' : 'Novo lançamento', depois: mostrarFichaAtiva, corpo: () => html`<div class="folha-corpo">${reg || l ? '' : tiposDeLancamento('abastecer')}${qualVeiculo(F)}
      <div class="tres">${campo('Total', numeroCampo('f-total', F.total, { prefixo: 'R$' }))}${campo(V.unidade(F.combustivel) === 'L' ? 'Litros' : V.unidade(F.combustivel), numeroCampo('f-litros', F.litros, { ph: '0,00' }))}${campo('Preço', numeroCampo('f-preco', F.preco, { ph: '0,000' }))}</div><p class="dica">Digite dois e o terceiro aparece sozinho.</p>
      ${campo('Km no painel', numeroCampo('f-km', F.km, { ph: '0', sufixo: 'km' }))}<p class="dica" id="f-kmd">${kmOk(F)}</p>${chave('cheio', F.cheio, 'Enchi o tanque', 'É o que permite calcular o consumo')}
      <div class="campo"><span>Combustível</span>${fichas('combustivel', V.COMBUSTIVEIS.map((c) => [c, c]), F.combustivel)}</div>
      ${campo('Posto', texto('f-local', F.local, { ph: 'Nome do posto', lista: 'd-postos' }))}<datalist id="d-postos">${postos.slice(0, 40).map((p) => html`<option value="${p.nome}">`)}</datalist>
      <div class="campo"><span>Bandeira</span>${fichas('bandeira', V.bandeiras(B).map((x) => [x, x]), F.bandeira)}</div>${quandoFoi(F)}${reg ? (B.porId.get(reg.lancamento) ? pagamento(F, B.porId.get(reg.lancamento)) : '') : pagamento(F, l)}${campo('Observação', texto('f-obs', F.obs, { max: 400 }))}</div>
      <footer class="folha-pe">${reg ? html`<button type="button" class="btn perigo-leve so-icone" data-a="apagar" aria-label="Excluir">${icone('lixeira')}</button>` : ''}<button type="submit" class="btn">Salvar</button></footer>`,
    acoes: { ...basicas(F, () => f, (k) => { if (k === 'veiculo') { const u = ult(F.veiculo); F.combustivel = u?.combustivel || V.veiculo(B, F.veiculo).combustivel || F.combustivel; } }), tipo: (el) => { if (el.dataset.id !== 'abastecer') comuns.novo({ dataset: { id: el.dataset.id } }); },
      campo: (el, ev) => {
        const k = el.id.slice(2); F[k] = el.value; F.valor = F.total;
        if (['total', 'litros', 'preco'].includes(k)) { const i = ordem.indexOf(k); if (i >= 0) ordem.splice(i, 1); if (el.value) ordem.push(k); contas(); F.valor = F.total; ['total', 'litros', 'preco'].forEach((c) => { if (c !== k) $('#f-' + c, f.el).value = F[c]; }); const d = $('#f-dica', f.el); if (d) pintar(d, dicaDaDespesa(F)); return; }
        if (k === 'local') { const p = postos.find((x) => norm(x.nome) === norm(F.local)), b = p?.bandeira || V.bandeiraPeloNome(F.local); if (b && b !== F.bandeira) { F.bandeira = b; f.desenhar(); } return; }
        if (k === 'km') return pintar($('#f-kmd', f.el), kmOk(F));
        if (ev.type === 'change') { if (k === 'data') F.fatura = ''; f.desenhar(); }
      },
      virar: (el) => { F[el.dataset.id] = !F[el.dataset.id]; f.desenhar(); }, apagar: () => apagarRegistro(reg, f), enviar: () => { try { salvar(); } catch (e) { falha(e); } } } });
  const t = $('#f-total', f.el); if (!t.value) t.focus({ preventScroll: true }); else $('#f-km', f.el).focus({ preventScroll: true });
  function salvar() {
    contas(); const total = valorDe(F.total), litros = valorDe(F.litros), km = valorDe(F.km); if (!(total > 0) && !(litros > 0)) throw new Error('Digite o valor ou os litros'); if (!dataOk(F.data)) throw new Error('Confira a data');
    const r = { id: reg?.id || novoId('a'), veiculo: F.veiculo, data: F.data, tipo: 'abastecimento', km: km || '', valor: total || '', litros: litros || '', preco_litro: valorDe(F.preco) || '', combustivel: F.combustivel, bandeira: F.bandeira || '', local: (F.local || '').trim(), tanque_cheio: F.cheio ? 'sim' : 'não', obs: (F.obs || '').trim() };
    const volta = gravarRegistro({ r, reg, l, F, desc: r.local || 'Combustível', categoria: E.B.categorias.find((c) => /combust/i.test(c.nome) && c.tipo === 'despesa')?.nome || 'Combustível', junto: o.junto });
    f.fechar(); const v = V.veiculo(E.B, F.veiculo), t2 = V.tanques(E.B, F.veiculo).find((x) => x.ate.id === r.id); avisoComVolta(t2 && !t2.fora ? `Salvo. ${v.nome} fez ${dec(t2.kml)} km/L neste tanque` : 'Abastecimento salvo', volta);
  }
};
// Grava o registro do veículo e, quando for o caso, o gasto que sai da conta ou do cartão.
function gravarRegistro({ r, reg, l, F, desc, categoria, junto }) {
  preferir({ veiculo: r.veiculo }); const B = E.B, ops = [];
  if (reg) {
    const d = diferenca(reg, r); if (d) ops.push({ acao: 'salvarRegistros', itens: [d] });
    const g = B.porId.get(reg.lancamento); if (g && !(g.parcelas > 1)) { const m = diferenca(g, { id: g.id, valor: r.valor || g.valor, data: r.data, veiculo: r.veiculo }); if (m) { if (m.data && R.ehCartao(B, g.conta)) m.fatura = R.faturaDaCompra(B.conta.get(g.conta), r.data); ops.push({ acao: 'salvar', itens: [m] }); } }
    return enviarComVolta(...ops);
  }
  if (l) { r.lancamento = l.id; if (!r.valor) r.valor = l.valor; const alvo = l.grupo && l.repete !== 'mensal' ? B.grupos.get(l.grupo) : [l]; ops.push({ acao: 'salvar', itens: alvo.filter((x) => x.veiculo !== r.veiculo).map((x) => ({ id: x.id, veiculo: r.veiculo })) }); }
  else if (!F.semGasto && r.valor > 0) {
    if (!F.conta) throw new Error('Escolha com o que foi pago');
    const itens = itensDaDespesa({ ...F, valor: paraCampo(r.valor) }, { descricao: desc, categoria, veiculo: r.veiculo, obs: r.obs }); preferir({ conta: F.conta });
    if (F.modo === 'parcelado' && F.valorE === 'parcela') r.valor = arred(itens.reduce((s, i) => s + i.valor, 0));
    r.lancamento = itens[0].id; ops.push({ acao: 'salvar', itens }, ...(junto?.(itens[0].id) || []));
  }
  ops.push({ acao: 'salvarRegistros', itens: [r] }); return enviarComVolta(...ops);
}
async function apagarRegistro(reg, f) {
  const g = E.B.porId.get(reg.lancamento), q = await escolher({ titulo: 'Excluir registro', opcoes: [{ v: 'reg', nome: 'Tirar só do histórico do veículo', sub: g ? 'O gasto continua no extrato' : '' }, ...(g && !(g.parcelas > 1) ? [{ v: 'tudo', nome: 'Excluir também o gasto', sub: `${brl(g.valor)} em ${E.B.conta.get(g.conta)?.nome || ''}`, perigo: true }] : [])] });
  if (q && fazer('Excluído', { acao: 'excluirRegistros', ids: [reg.id] }, q === 'tudo' && { acao: 'excluir', ids: [g.id] })) f.fechar();
}
comuns.registro = (el) => { const r = E.B.registros.find((x) => x.id === el.dataset.id); if (r) comuns[r.tipo === 'abastecimento' ? 'abastecer' : 'manutencao']({ registro: r }); };

/* ------------------------------------------------- óleo, oficina e outros */
comuns.manutencao = (o = {}) => {
  if (precisaVeiculo()) return; const B = E.B, reg = o.registro, { l, F } = inicial(o), sep = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (reg) Object.assign(F, { id: reg.id, veiculo: reg.veiculo, data: reg.data, tipo: reg.tipo, km: reg.km ? inteiro(reg.km) : '', valor: reg.valor ? paraCampo(reg.valor) : '', servicos: sep(reg.servicos), descricao: reg.descricao, local: reg.local, proxima_km: reg.proxima_km ? inteiro(reg.proxima_km) : '', proxima_data: reg.proxima_data, obs: reg.obs });
  else { const total = l ? (l.grupo && l.repete !== 'mensal' ? B.grupos.get(l.grupo).reduce((s, x) => s + x.valor, 0) : l.valor) : 0, tipoL = l && V.historico(B, l.veiculo).find((i) => i.l?.id === l.id)?.tipo; Object.assign(F, { tipo: F.tipo || (tipoL && tipoL !== 'abastecimento' ? tipoL : 'manutencao'), km: '', valor: l ? paraCampo(total) : F.valor || '', servicos: F.servicos || (F.tipo === 'oleo' ? ['Óleo do motor'] : []), descricao: '', local: l ? l.descricao : F.local || '', proxima_km: '', proxima_data: '' }); }
  const mecanico = () => ['oleo', 'manutencao', 'pneu'].includes(F.tipo), v = () => V.veiculo(B, F.veiculo), sugerido = () => { const n = F.servicos[0], p = n && (B.revisoes.find((x) => x.veiculo === F.veiculo && norm(x.nome) === norm(n)) ? null : V.PLANO_PADRAO[v().tipo]?.[n]); const km = valorDe(F.km); return p && km && p[0] ? km + p[0] : 0; };
  const f = folha({ titulo: reg ? V.TIPOS[reg.tipo]?.nome || 'Registro' : l ? 'Completar registro' : 'Novo lançamento', depois: mostrarFichaAtiva, corpo: () => html`<div class="folha-corpo">${reg || l ? '' : tiposDeLancamento('manutencao')}${qualVeiculo(F)}
      <div class="campo"><span>Tipo</span><div class="cats">${Object.entries(V.TIPOS).filter(([k]) => k !== 'abastecimento').map(([k, t]) => html`<button type="button" class="ficha" aria-pressed="${F.tipo === k}" data-a="ficha" data-k="tipo" data-id="${k}">${icone(t.icone)}${t.nome}</button>`)}</div></div>
      ${valorao(F)}${mecanico() ? html`<div class="campo"><span>O que foi feito</span><div class="cats">${[...new Set([...F.servicos, ...V.SERVICOS[v().tipo] || V.SERVICOS.carro])].slice(0, F.todos ? 60 : Math.max(9, F.servicos.length + 5)).map((s) => html`<button type="button" class="ficha" aria-pressed="${F.servicos.includes(s)}" data-a="servico" data-id="${s}">${s}</button>`)}<button type="button" class="ficha mais" data-a="todos">${F.todos ? 'Menos' : 'Ver todos'}</button></div></div>` : ''}
      ${campo(mecanico() ? 'Detalhe (marca, peça)' : 'Descrição', texto('f-descricao', F.descricao, { ph: F.tipo === 'oleo' ? '5W30 sintético, 4 litros' : 'Opcional' }))}
      <div class="dois">${campo('Km no painel', numeroCampo('f-km', F.km, { ph: '0', sufixo: 'km' }))}${campo('Onde', texto('f-local', F.local, { ph: 'Oficina, loja…' }))}</div><p class="dica" id="f-kmd">${kmOk(F)}</p>
      ${mecanico() ? html`<details class="mais-campos" ${F.proxima_km || F.proxima_data ? html`open` : ''}><summary>Lembrar da próxima</summary><div class="dois">${campo('Com quantos km', numeroCampo('f-proxima_km', F.proxima_km, { ph: sugerido() ? inteiro(sugerido()) : '0', sufixo: 'km' }))}${campo('Ou em que data', html`<input id="f-proxima_data" type="date" value="${F.proxima_data}" data-m="campo">`)}</div><p class="dica">Se o item já está no plano de revisões, não precisa: a contagem recomeça sozinha.</p></details>` : ''}
      ${quandoFoi(F)}${reg ? (B.porId.get(reg.lancamento) ? pagamento(F, B.porId.get(reg.lancamento)) : '') : pagamento(F, l)}${campo('Observação', texto('f-obs', F.obs, { max: 400 }))}</div>
      <footer class="folha-pe">${reg ? html`<button type="button" class="btn perigo-leve so-icone" data-a="apagar" aria-label="Excluir">${icone('lixeira')}</button>` : ''}<button type="submit" class="btn">Salvar</button></footer>`,
    acoes: { ...basicas(F, () => f, (k) => { if (k === 'tipo' && F.tipo === 'oleo' && !F.servicos.length) F.servicos = ['Óleo do motor']; }), tipo: (el) => { if (el.dataset.id !== 'manutencao') comuns.novo({ dataset: { id: el.dataset.id } }); },
      campo: (el, ev) => { const k = el.id.slice(2); F[k] = el.value; if (k === 'km') pintar($('#f-kmd', f.el), kmOk(F)); if (k === 'valor') { const d = $('#f-dica', f.el); if (d) pintar(d, dicaDaDespesa(F)); } if (ev.type === 'change') f.desenhar(); },
      servico: (el) => { const s = el.dataset.id; F.servicos = F.servicos.includes(s) ? F.servicos.filter((x) => x !== s) : [...F.servicos, s]; f.desenhar(); }, todos: () => { F.todos = !F.todos; f.desenhar(); },
      virar: (el) => { F[el.dataset.id] = !F[el.dataset.id]; f.desenhar(); }, apagar: () => apagarRegistro(reg, f), enviar: () => { try { salvar(); } catch (e) { falha(e); } } } });
  function salvar() {
    const valor = valorDe(F.valor), km = valorDe(F.km), serv = mecanico() ? F.servicos.join(', ') : '', nome = V.TIPOS[F.tipo].nome; if (!dataOk(F.data)) throw new Error('Confira a data'); if (!valor && !km && !serv && !F.descricao) throw new Error('Preencha pelo menos o valor ou o que foi feito');
    const r = { id: reg?.id || novoId('a'), veiculo: F.veiculo, data: F.data, tipo: F.tipo, km: km || '', valor: valor || '', descricao: F.descricao.trim(), servicos: serv.slice(0, 480), local: (F.local || '').trim(), proxima_km: valorDe(F.proxima_km) || '', proxima_data: F.proxima_data || '', obs: (F.obs || '').trim() };
    const cs = E.B.categorias.filter((c) => c.tipo === 'despesa').map((c) => c.nome), cat = (re, alt) => cs.find((c) => re.test(norm(c))) || alt;
    const volta = gravarRegistro({ r, reg, l, F, desc: r.local || (serv && serv.length < 60 ? serv : '') || r.descricao || nome, categoria: F.tipo === 'seguro' ? cat(/^seguro/, 'Seguros') : F.tipo === 'pedagio' ? cat(/^transporte/, 'Transporte') : cat(/^veiculo/, cat(/^outros/, 'Outros')), junto: o.junto });
    f.fechar(); avisoComVolta('Salvo no histórico de ' + v().nome, volta);
  }
};

/* ------------------------------------------------------ plano de revisões */
function editarPlano(v, p) {
  const od = V.odometro(E.B, v), F = p ? { nome: p.nome, cada_km: p.cada_km ? inteiro(p.cada_km) : '', cada_meses: p.cada_meses || '', base_km: p.base_km ? inteiro(p.base_km) : '', base_data: p.base_data } : { nome: '', cada_km: '', cada_meses: '', base_km: od.km ? inteiro(od.km) : '', base_data: hoje() };
  const f = folha({ titulo: p ? 'Editar revisão' : 'Nova revisão', corpo: () => html`<div class="folha-corpo">${campo('O que', texto('f-nome', F.nome, { lista: 'd-serv', ph: 'Óleo do motor' }))}<datalist id="d-serv">${(V.SERVICOS[v.tipo] || V.SERVICOS.carro).map((s) => html`<option value="${s}">`)}</datalist>
      <div class="dois">${campo('A cada', numeroCampo('f-cada_km', F.cada_km, { ph: '10.000', sufixo: 'km' }))}${campo('Ou a cada', numeroCampo('f-cada_meses', String(F.cada_meses), { ph: '12', sufixo: 'meses' }))}</div><p class="dica">Vale o que vier primeiro. Confira os intervalos no manual.</p>
      <div class="dois">${campo('Feita com', numeroCampo('f-base_km', F.base_km, { ph: '0', sufixo: 'km' }))}${campo('Em', html`<input id="f-base_data" type="date" value="${F.base_data}" data-m="campo">`)}</div></div>${pe('Salvar', p ? html`<button type="button" class="btn perigo-leve so-icone" data-a="tirar" aria-label="Excluir">${icone('lixeira')}</button>` : '')}`,
    acoes: { campo: (el) => { F[el.id.slice(2)] = el.value; const x = V.PLANO_PADRAO[v.tipo]?.[F.nome]; if (el.id === 'f-nome' && x && !F.cada_km && !F.cada_meses) { F.cada_km = x[0] ? inteiro(x[0]) : ''; F.cada_meses = x[1] || ''; f.desenhar(); } },
      tirar: () => { if (fazer('Excluída', { acao: 'excluirRevisoes', ids: [p.id] })) f.fechar(); },
      enviar: () => { const o = { nome: F.nome.trim(), cada_km: valorDe(F.cada_km) || '', cada_meses: valorDe(F.cada_meses) || '', base_km: valorDe(F.base_km) || '', base_data: F.base_data || '' }; if (!o.nome) return aviso('Diga o que é', { erro: true }); if (!o.cada_km && !o.cada_meses) return aviso('Informe de quantos em quantos km ou meses', { erro: true });
        const it = p ? diferenca(p, { id: p.id, ...o }) : { id: novoId('p'), veiculo: v.id, ativo: 'sim', ...o }; if (!it || fazer('Salvo', { acao: 'salvarRevisoes', itens: [it] })) f.fechar(); } } });
}
function planoPronto(v) {
  const B = E.B, tem = new Set(B.revisoes.filter((p) => p.veiculo === v.id).map((p) => norm(p.nome))), itens = Object.entries(V.PLANO_PADRAO[v.tipo] || V.PLANO_PADRAO.carro).filter(([n]) => !tem.has(norm(n))), od = V.odometro(B, v), F = { quais: itens.slice(0, 6).map(([n]) => n) };
  if (!itens.length) return aviso('Todos os itens comuns já estão no plano');
  const f = folha({ titulo: 'Itens comuns', corpo: () => html`<div class="folha-corpo"><p class="texto">Intervalos comuns para ${v.tipo === 'moto' ? 'motos' : 'carros'}. Confira no manual e ajuste depois, se precisar.</p><div class="grupo">${itens.map(([n, [km, m]]) => chave(n, F.quais.includes(n), n, [km ? `${inteiro(km)} km` : '', m ? plural(m, 'mês', 'meses') : ''].filter(Boolean).join(' ou ')))}</div><p class="dica">A contagem começa hoje, com ${od.km ? inteiro(od.km) + ' km' : 'o km que você informar'}. Se souber quando foi a última vez, toque no item depois e corrija.</p></div>${pe(`Incluir ${F.quais.length}`)}`,
    acoes: { virar: (el) => { const n = el.dataset.id; F.quais = F.quais.includes(n) ? F.quais.filter((x) => x !== n) : [...F.quais, n]; f.desenhar(); }, enviar: () => { if (F.quais.length && !fazer('Plano criado', { acao: 'salvarRevisoes', itens: itens.filter(([n]) => F.quais.includes(n)).map(([nome, [km, m]]) => ({ id: novoId('p'), veiculo: v.id, nome, cada_km: km || '', cada_meses: m || '', base_km: od.km || '', base_data: hoje(), ativo: 'sim' })) })) return; f.fechar(); } } });
}

/* -------------------------------------------------- organizar o que passou */
const emLotes = (itens) => { const ops = []; for (let i = 0; i < itens.length; i += 300) ops.push({ acao: 'salvar', itens: itens.slice(i, i + 300) }); return ops; };
function organizar() {
  const B0 = E.B, todos = V.semVeiculo(B0), vs = V.veiculosAtivos(B0), F = { feitos: V.pelaPlaca(B0, todos), mexeu: false }, prontos = Object.keys(F.feitos).length; let mostrar = 25;
  // o que foi marcado é gravado ao fechar, seja pelo botão ou pelo X (dá para desfazer)
  const guardar = () => {
    if (!F.mexeu) return;
    const ops = emLotes(Object.entries(F.feitos).flatMap(([id, veiculo]) => { const l = E.B.porId.get(id); return !l ? [] : (l.grupo ? E.B.grupos.get(l.grupo) : [l]).map((x) => ({ id: x.id, veiculo })); })), novas = [];
    // pedágio com placa mostra qual é a placa do veículo: guardada, os próximos entram sozinhos
    vs.filter((v) => !v.placa).forEach((v) => { const ps = [...new Set(todos.filter((l) => F.feitos[l.id] === v.id).map(V.placaEm).filter(Boolean))]; if (ps.length === 1 && V.placasSoltas(E.B).includes(ps[0]) && !novas.some((x) => x.placa === ps[0])) novas.push({ id: v.id, placa: ps[0], nome: v.nome }); });
    if (novas.length) ops.push({ acao: 'salvarVeiculos', itens: novas.map(({ id, placa }) => ({ id, placa })) });
    if (ops.length) fazer(novas.length ? `Histórico organizado. Placa guardada: ${novas.map((x) => `${x.nome} ${x.placa}`).join(', ')}` : 'Histórico organizado', ...ops);
  };
  guardar.sempre = true;
  const f = folha({ titulo: 'De qual veículo?', aoFechar: guardar, corpo: () => html`<div class="folha-corpo"><p class="texto">Toque no veículo de cada gasto. O que não for de veículo pode ficar como está.</p>${prontos ? html`<p class="nota">${plural(prontos, 'gasto já marcado', 'gastos já marcados')} pela placa. Confira e salve.</p>` : ''}${vs.length === 1 && Object.keys(F.feitos).length < todos.length ? html`<button type="button" class="btn leve largo" data-a="todos">Todos são: ${vs[0].nome}</button>` : ''}<div class="organiza">${todos.slice(0, mostrar).map((l) => html`<div class="item ${F.feitos[l.id] ? 'feito' : ''}"><p><b>${l.descricao}</b><span class="v">${brl(l.valor)}</span></p><small>${dataBr(l.data)} · ${l.categoria} · ${E.B.conta.get(l.conta)?.nome || ''}</small><div class="fichas">${vs.map((v) => html`<button type="button" class="ficha" aria-pressed="${F.feitos[l.id] === v.id}" data-a="de" data-k="${l.id}" data-id="${v.id}">${figura(v)}${v.nome}</button>`)}</div></div>`)}</div>${todos.length > mostrar ? html`<button type="button" class="btn leve largo" data-a="mais">Mostrar mais ${Math.min(25, todos.length - mostrar)}</button>` : ''}</div>${pe(Object.keys(F.feitos).length ? `Salvar ${Object.keys(F.feitos).length}` : 'Fechar')}`,
    acoes: { mais: () => { mostrar += 25; f.desenhar(); }, todos: () => { F.mexeu = true; todos.forEach((l) => { F.feitos[l.id] = vs[0].id; }); f.desenhar(); },
      de: (el) => {
        const { k, id } = el.dataset; F.mexeu = true;
        if (F.feitos[k] === id) delete F.feitos[k];
        else { const outros = V.iguais(todos, todos.find((l) => l.id === k)).filter((l) => !F.feitos[l.id]); [k, ...outros.map((l) => l.id)].forEach((x) => { F.feitos[x] = id; }); if (outros.length) aviso(`Marquei também ${plural(outros.length, 'gasto igual', 'gastos iguais')}`); }
        f.desenhar();
      },
      enviar: () => { F.mexeu = true; f.fechar(); } } });
}

/* ----------------------------------------------------- etanol ou gasolina */
function etanolOuGasolina(v) {
  const p = V.proporcaoEtanol(E.B, v), ult = (fam) => { const r = V.registrosDo(E.B, v.id).filter((x) => V.familia(x.combustivel) === fam && x.preco_litro).at(-1); return r && diasEntre(r.data, hoje()) < 60 ? paraCampo(r.preco_litro, 2) : ''; }, F = { gas: ult('Gasolina'), eta: ult('Etanol') };
  const res = () => { const g = valorDe(F.gas), e = valorDe(F.eta); if (!g || !e) return 'Digite os dois preços.'; const r = e / g; return html`<b>${r <= p.valor ? 'Etanol' : 'Gasolina'} compensa.</b> O etanol está a ${Math.round(r * 100)}% da gasolina, e o limite ${p.minha ? 'deste veículo' : 'mais usado'} é ${Math.round(p.valor * 100)}%.`; };
  const f = folha({ titulo: 'Etanol ou gasolina?', classe: 'pequena', corpo: () => html`<div class="folha-corpo"><div class="dois">${campo('Gasolina', numeroCampo('f-gas', F.gas, { prefixo: 'R$' }))}${campo('Etanol', numeroCampo('f-eta', F.eta, { prefixo: 'R$' }))}</div><p class="resposta" id="f-res">${res()}</p><p class="nota">${p.minha ? 'Calculado com o consumo que você registrou com cada combustível.' : 'Quando houver tanques cheios com os dois combustíveis, a conta passa a usar o consumo do seu veículo.'}</p></div>`, acoes: { campo: (el) => { F[el.id.slice(2)] = el.value; pintar($('#f-res', f.el), res()); }, enviar: () => f.fechar() } });
}
