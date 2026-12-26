// Caixa de entrada dos bancos: conferir o que chegou, ligar contas, regras e importação de extrato.
import { html, brl, hoje, somaDias, somaMes, dataCurta, dataBr, nomeMes, soMes, haQuanto, plural, norm, diasEntre, num, quando } from '../util.js';
import { icone } from '../icones.js';
import { E, enviar, pedirAgora } from '../estado.js';
import * as R from '../regras.js';
import * as N from '../novos.js';
import { lerArquivo } from '../importar.js';
import { veiculosAtivos } from '../veiculos.js';
import { comuns, folha, aviso, falha, fazer, confirmar, secao, vazio, din, bolinha, selo, figCat, fichas, campo, texto, lista, chave, pe, abas, linhaAcao, opcoesContas, mostrarFichaAtiva, categoriasFichas } from './pecas_lancar.js';

export const PLUGGY = 'https://passport.pluggy.ai/acesso-api';
export const enderecoDaPlanilha = (B) => (/^https:\/\/docs\.google\.com\/spreadsheets\//.test(B.planilha) ? B.planilha : '');
const MODOS = [['perguntar', 'Perguntar antes', 'Tudo espera em Conferir e você confirma com um toque.'], ['automatico', 'Lançar sozinho', 'O que o app reconhece entra direto. O que for novidade espera por você.'],
  ['ajuste', 'Somar no Ajuste do mês', 'As saídas viram um lançamento só por mês, com a lista na observação. Combustível, gastos de veículo, entradas, transferências e faturas continuam separados.']];
const tipoDe = (b) => ({ cartao: 'cartão', poupanca: 'poupança' }[b.tipo] || 'conta');
export const nomeBanco = (b) => [b.instituicao, norm(b.instituicao).includes(norm(tipoDe(b))) ? '' : tipoDe(b), b.final].filter(Boolean).join(' ');
let buscando = false;

export const bancos = {
  titulo: 'Bancos', volta: 'mais',
  desenhar([aba]) {
    const B = E.B, ligado = (B.automacao.bancos || []).length > 0 || B.bancos.length > 0;
    if (!ligado && !B.novos.length) return comoLigar(B);
    aba = ['feitos', 'conexoes'].includes(aba) ? aba : 'conferir';
    const ns = N.novosParaConferir(B), semLigar = B.bancos.filter((b) => !b.conta && !b.modo), ult = B.bancos.map((b) => String(b.atualizado_em || '')).sort().at(-1);
    return html`<div class="acoes-topo"><button type="button" class="btn" data-a="buscar" ${buscando || !ligado ? html`disabled` : ''}>${icone('girar', buscando ? 'girando' : '')}${buscando ? 'Buscando…' : 'Buscar agora'}</button><button type="button" class="btn leve" data-a="importar">${icone('importar')}Importar</button></div>
    ${ult ? html`<p class="nota centro">Última busca ${haQuanto(ult)}. A planilha busca sozinha às 6h e às 18h.</p>` : ''}
    ${semLigar.length && aba !== 'conexoes' ? html`<button type="button" class="faixa toque" data-a="aba" data-id="conexoes">${icone('link')}<p><b>${plural(semLigar.length, 'conta encontrada', 'contas encontradas')} no Pluggy.</b> Toque para dizer qual é cada uma no app.</p></button>` : ''}
    ${abas([['conferir', ns.length ? `Conferir (${ns.length})` : 'Conferir'], ['feitos', 'Já resolvidos'], ['conexoes', 'Conexões']], aba)}${{ conferir: abaConferir, feitos: abaFeitos, conexoes: abaConexoes }[aba](B, ns)}`;
  },
  acoes: {
    aba: (el) => location.replace('#/bancos/' + el.dataset.id), buscar, importar, conferir: (el) => conferir(acha(el)), ligar: (el) => ligar(E.B.bancos.find((b) => b.id === el.dataset.id)), regra: (el) => editarRegra(E.B.regras.find((r) => r.id === el.dataset.id)),
    confirmar: (el) => { const n = acha(el); if (n) fazer('Lançado: ' + n.titulo, ...N.lancarNovo(E.B, n).ops); },
    todos: () => { const ns = N.novosParaConferir(E.B).filter((n) => N.ehSeguro(E.B, n)); if (ns.length) fazer(plural(ns.length, 'lançamento confirmado', 'lançamentos confirmados'), ...N.lancarVarios(E.B, ns)); },
    feito: (el) => { const n = acha(el); if (n) verFeito(n); }
  }
};
const acha = (el) => E.B.novos.find((n) => n.id === el.dataset.id);

function comoLigar(B) {
  const p = enderecoDaPlanilha(B);
  return html`<div class="cartao apresenta"><span class="figura grande">${icone('banco')}</span><h2>Os lançamentos podem chegar sozinhos</h2><p>O Meu Pluggy lê seus bancos pelo Open Finance, só para consulta. A planilha busca o que é novo duas vezes por dia e o app reconhece o que você já lançou.</p>
    <ol class="passos"><li>No Meu Pluggy, abra <b>Acesso via API</b> e crie um acesso com os seus bancos.</li><li>Na planilha, abra <b>Finanças › Conectar bancos</b> e cole os dados que ele mostrar.</li><li>Volte aqui e diga qual conta do app corresponde a cada banco.</li></ol>
    <div class="acoes-topo"><a class="btn" href="${PLUGGY}" target="_blank" rel="noopener noreferrer">Abrir o Meu Pluggy</a>${p ? html`<a class="btn leve" href="${p}" target="_blank" rel="noopener noreferrer">Abrir a planilha</a>` : ''}</div></div>
    <div class="grupo">${linhaAcao('importar', 'importar', 'Prefiro importar um arquivo', 'Extrato em OFX ou CSV, baixado do app do banco')}</div>`;
}

/* --------------------------------------------------------------- conferir */
function oQueE(B, n) {
  if (n.tipo === 'transferencia') return n.destino ? `${n.sentido === 'entrada' ? 'veio de' : 'foi para'} ${B.conta.get(n.destino)?.nome || ''}` : `transferência ${n.sentido === 'entrada' ? 'de onde?' : 'para onde?'}`;
  if (n.tipo === 'pagamento') return n.destino ? `fatura ${B.conta.get(n.destino)?.nome || ''} ${n.fatura ? nomeMes(n.fatura) : ''}` : 'fatura de qual cartão?';
  return n.categoria || 'sem categoria';
}
function figuraNovo(B, n) {
  if (n.tipo === 'transferencia') return html`<span class="figura">${icone('troca')}</span>`; if (n.tipo === 'pagamento') return html`<span class="figura">${icone('cartao')}</span>`;
  return figCat(R.categoria(B, n.categoria, n.tipo === 'entrada' ? 'entrada' : 'despesa'));
}
function linhaNova(B, n, a = 'conferir') {
  const entrou = n.sentido === 'entrada', certo = a === 'conferir' && N.ehSeguro(B, n);
  return html`<div class="linha-dupla"><button type="button" class="linha" data-a="${a}" data-id="${n.id}">${figuraNovo(B, n)}<span class="meio"><b>${n.titulo || n.descricao}</b><small>${[oQueE(B, n), n.parcelas > 1 ? `${n.parcela} de ${n.parcelas}` : '', N.MOTIVOS[n.motivo]].filter(Boolean).join(' · ')}</small></span><span class="dir"><b class="v ${entrou ? 'entrou' : ''}">${entrou ? '+ ' : ''}${brl(n.valor).slice(3)}</b><small>${dataCurta(n.data)}</small></span>${certo || a !== 'conferir' ? '' : icone('direita', 'seta')}</button>${certo ? html`<button type="button" class="redondo pago" data-a="confirmar" data-id="${n.id}" aria-label="Confirmar ${n.titulo}">${icone('certo')}</button>` : ''}</div>`;
}
function abaConferir(B, ns) {
  if (!ns.length) return vazio(B.bancos.some((b) => b.conta) ? 'Tudo conferido. O que chegar de novo aparece aqui e no Início.' : 'Nada para conferir.');
  const certos = ns.filter((n) => N.ehSeguro(B, n)), porConta = B.contas.map((c) => [c, ns.filter((n) => n.conta === c.id).sort((a, b) => b.data.localeCompare(a.data))]).filter(([, l]) => l.length);
  return html`${certos.length > 1 ? html`<div class="cartao confirma"><p><b>Reconheci ${certos.length} de ${ns.length}.</b> Dê uma olhada na lista e confirme todos juntos.</p><button type="button" class="btn largo" data-a="todos">${icone('certo')}Confirmar os ${certos.length}</button></div>` : ''}
    ${porConta.map(([c, l]) => secao(html`${bolinha(c.cor)}${c.nome}`, html`<div class="grupo">${l.map((n) => linhaNova(B, n))}</div>`, html`<small>${l.length}</small>`))}`;
}

function conferir(n) {
  if (!n) return;
  const B = E.B, c = B.conta.get(n.conta), cartao = c.tipo === 'cartao', saiu = n.sentido === 'saida', previsto = n.motivo === 'previsto' && B.porId.get(n.lancamento), vs = veiculosAtivos(B), parecidos = previsto ? [] : N.parecidosNoApp(B, n);
  const F = { tipo: n.tipo, titulo: n.titulo, categoria: n.categoria, destino: n.destino, fatura: n.fatura, veiculo: n.veiculo, parcela: n.parcela || 1, parcelas: n.parcelas || 1, contem: N.trecho(n.descricao), lembrar: false, separado: false };
  const tipos = cartao ? [] : saiu ? [['despesa', 'Gasto'], ['transferencia', 'Transferência'], ['pagamento', 'Fatura de cartão']] : [['entrada', 'Entrada'], ['transferencia', 'Transferência'], ['despesa', 'Estorno']];
  const abertas = () => R.faturasDoCartao(B, F.destino).filter((x) => x.restante > 0.004).slice(0, 4), regra = () => N.regraDe(n, F, F.contem.trim()), outros = () => (F.contem.trim().length > 2 ? N.iguais(B, regra(), n.id).filter((o) => o.motivo !== 'previsto') : []);
  const ehPrevisto = () => previsto && !F.separado, combustivel = () => F.tipo === 'despesa' && /combust/i.test(F.categoria);
  const arrumar = (k) => {
    if (k === 'tipo') { F.categoria = B.categorias.some((x) => x.nome === F.categoria && x.tipo === (F.tipo === 'entrada' ? 'entrada' : 'despesa')) ? F.categoria : ''; F.destino = ''; if (F.tipo === 'pagamento') F.destino = R.cartoes(B).find((x) => x.conta_pagamento === c.id)?.id || R.cartoes(B)[0]?.id || ''; if (F.tipo === 'transferencia') F.destino = R.contasCorrentes(B).find((x) => x.id !== c.id)?.id || ''; }
    if (F.tipo === 'pagamento' && (k === 'tipo' || k === 'destino')) { const a = abertas(); F.fatura = (a.find((x) => Math.abs(x.restante - n.valor) < 0.05) || a[0])?.ym || ''; }
  };
  const detalhes = () => html`${campo('Nome no app', texto('f-titulo', F.titulo))}
    ${F.tipo === 'despesa' || F.tipo === 'entrada' ? categoriasFichas(F, F.tipo) : ''}
    ${F.tipo === 'transferencia' ? html`<div class="campo"><span>${saiu ? 'Foi para' : 'Veio de'}</span>${fichas('destino', [...opcoesContas(B, { cartoes: false }).filter(([id]) => id !== c.id), ...(saiu ? [['', 'Fora do app']] : [])], F.destino)}</div>` : ''}
    ${F.tipo === 'pagamento' ? html`<div class="campo"><span>Cartão</span>${fichas('destino', opcoesContas(B, { contas: false }), F.destino)}</div><div class="campo"><span>Fatura</span>${fichas('fatura', abertas().map((x) => [x.ym, `${nomeMes(x.ym)} · ${brl(x.restante)}`]), F.fatura)}</div>` : ''}
    ${F.tipo === 'despesa' && vs.length ? html`<div class="campo"><span>De qual veículo?</span>${fichas('veiculo', [['', 'Nenhum'], ...vs.map((v) => [v.id, v.nome, '', v.tipo === 'moto' ? 'moto' : 'carro'])], F.veiculo)}</div>` : ''}
    ${cartao && saiu ? html`<div class="dois">${campo('Fatura', lista('f-fatura', [-1, 0, 1].map((k) => somaMes(n.fatura || R.faturaDaCompra(c, n.data), k)).map((m) => [m, nomeMes(m, true)]), F.fatura || R.faturaDaCompra(c, n.data)))}${campo('Parcelas', lista('f-parcelas', Array.from({ length: 48 }, (_, i) => [i + 1, i ? i + 1 + 'x' : 'à vista']), F.parcelas))}</div>
      ${+F.parcelas > 1 ? campo('Qual parcela é esta?', lista('f-parcela', Array.from({ length: +F.parcelas }, (_, i) => [i + 1, `${i + 1} de ${F.parcelas}`]), F.parcela), `As próximas são lançadas também, de ${brl(n.valor)} cada.`) : ''}` : ''}`;
  const f = folha({
    titulo: 'Conferir', depois: mostrarFichaAtiva,
    corpo: () => html`<div class="folha-corpo"><div class="do-banco"><p class="grandao">${din(n.valor)}</p><p>${saiu ? 'Saiu de' : 'Entrou em'} <b>${c.nome}</b> ${dataBr(n.data)}${n.status === 'pendente' ? ', ainda em processamento' : ''}</p><small>${n.descricao}</small></div>
      ${previsto ? html`<div class="grupo"><div class="linha">${figuraNovo(B, previsto)}<span class="meio"><b>Já estava previsto</b><small>${previsto.descricao}, ${dataCurta(previsto.data)}, ${brl(previsto.valor)}</small></span></div>${chave('separado', F.separado, 'Não é este', 'Lança separado e o previsto continua')}</div>` : ''}
      ${ehPrevisto() ? '' : html`${tipos.length ? html`<div class="campo"><span>O que é</span>${fichas('tipo', tipos, F.tipo, { rola: false })}</div>` : ''}${detalhes()}
      ${parecidos.length ? html`<details class="mais-campos"><summary>Já lancei este (${parecidos.length} ${parecidos.length === 1 ? 'parecido' : 'parecidos'})</summary><div class="grupo">${parecidos.map((l) => html`<button type="button" class="linha" data-a="este" data-id="${l.id}">${figCat(R.categoria(B, l.categoria))}<span class="meio"><b>${l.descricao || l.categoria}</b><small>${[l.categoria, l.situacao === 'pendente' ? 'a pagar' : ''].filter(Boolean).join(' · ')}</small></span><span class="dir"><b class="v">${brl(Math.abs(l.valor)).slice(3)}</b><small>${dataCurta(l.data)}</small></span></button>`)}</div></details>` : ''}
      ${n.par || F.tipo === 'pagamento' ? '' : html`${chave('lembrar', F.lembrar, 'Lembrar para os próximos', 'Cria uma regra para este nome')}${F.lembrar ? campo('Quando a descrição tiver', texto('f-contem', F.contem, { max: 60 }), outros().length ? `Vale também para ${plural(outros().length, 'outro que está', 'outros que estão')} esperando.` : '') : ''}`}`}
      <div class="grupo">${!cartao && saiu && F.tipo === 'despesa' && !ehPrevisto() ? linhaAcao('ajuste', 'mais', `Somar no Ajuste ${soMes(n.data)}`, 'Junta com as outras saídas desta conta') : ''}${linhaAcao('ignorar', 'fechar', 'Ignorar', 'Não vira lançamento. Dá para voltar atrás em Já resolvidos')}</div></div>
      ${pe('Confirmar', combustivel() && (F.veiculo || vs.length) ? html`<button type="button" class="btn leve" data-a="litros">Pôr litros e km</button>` : '')}`,
    acoes: {
      campo: (el, ev) => { const k = el.id.slice(2); F[k] = el.value; if (k === 'parcelas' && +F.parcela > +F.parcelas) F.parcela = 1; if (ev.type === 'change') f.desenhar(); },
      ficha: (el) => { F[el.dataset.k] = el.dataset.id; arrumar(el.dataset.k); f.desenhar(); }, virar: (el) => { F[el.dataset.id] = !F[el.dataset.id]; f.desenhar(); },
      este: (el) => { if (fazer('Ligado ao que já estava lançado', ...N.ligarNovo(n, B.porId.get(el.dataset.id)).ops)) f.fechar(); },
      ajuste: () => { if (fazer(`Somado no Ajuste ${soMes(n.data)}`, ...N.ajusteDoMes(B, n, F.titulo.trim() || n.titulo).ops)) f.fechar(); },
      ignorar: () => { if (fazer('Ignorado', ...N.ignorarNovo(n).ops)) f.fechar(); }, enviar: () => salvar(false), litros: () => salvar(true)
    }
  });
  function salvar(litros) {
    if (!ehPrevisto()) {
      if ((F.tipo === 'despesa' || F.tipo === 'entrada') && !F.categoria) return aviso('Escolha uma categoria', { erro: true });
      if (F.tipo === 'pagamento' && (!F.destino || !F.fatura)) return aviso('Diga de qual cartão e fatura', { erro: true });
      if (F.tipo === 'transferencia' && !saiu && !F.destino) return aviso('Diga de qual conta veio', { erro: true });
    }
    const x = ehPrevisto() ? {} : { tipo: F.tipo, titulo: F.titulo.trim() || n.titulo, categoria: F.categoria, destino: F.destino, fatura: F.fatura, veiculo: F.veiculo || (litros ? vs[0].id : ''), parcela: +F.parcela, parcelas: +F.parcelas, separado: F.separado };
    const r = N.lancarNovo(B, n, x), ops = [...r.ops], iguais = F.lembrar && !ehPrevisto() ? outros() : [];
    if (F.lembrar && !ehPrevisto() && F.contem.trim().length > 2) ops.push({ acao: 'salvarRegras', itens: [regra()] }, ...N.lancarVarios(B, iguais, { tipo: x.tipo, titulo: x.titulo, categoria: x.categoria, destino: x.destino, veiculo: x.veiculo }));
    if (!fazer(iguais.length ? `Lançado, e mais ${plural(iguais.length, 'igual', 'iguais')}` : 'Lançado: ' + (x.titulo || n.titulo), ...ops)) return;
    f.fechar(); if (litros) comuns.abastecer({ lancamento: r.id });
  }
}

/* ----------------------------------------------------------- já resolvidos */
function abaFeitos(B) {
  const ord = (l) => l.sort((a, b) => b.data.localeCompare(a.data)), feitos = ord(B.novos.filter((n) => n.situacao === 'lancado')), fora = ord(B.novos.filter((n) => n.situacao === 'ignorado'));
  if (!feitos.length && !fora.length) return vazio('Nada por aqui ainda.');
  const bloco = (l) => html`<div class="grupo">${l.slice(0, 40).map((n) => linhaNova(B, n, 'feito'))}</div>${l.length > 40 ? html`<details class="mais-itens"><summary>Ver mais ${l.length - 40}</summary><div class="grupo">${l.slice(40).map((n) => linhaNova(B, n, 'feito'))}</div></details>` : ''}`;
  return html`<p class="nota">Últimos 45 dias.</p>${feitos.length ? secao('No app', bloco(feitos), html`<small>${feitos.length}</small>`) : ''}${fora.length ? secao('Ignorados', bloco(fora), html`<small>${fora.length}</small>`) : ''}`;
}
async function verFeito(n) {
  if (n.situacao === 'lancado' && E.B.porId.has(n.lancamento)) return comuns.lanc({ dataset: { id: n.lancamento } });
  if (await confirmar({ titulo: n.titulo || n.descricao, texto: `${brl(n.valor)} em ${dataBr(n.data)}. ${n.situacao === 'lancado' ? 'O lançamento foi excluído do app.' : `Ignorado: ${N.MOTIVOS[n.motivo] || 'por você'}.`} Quer conferir de novo?`, sim: 'Voltar para Conferir', nao: 'Deixar assim' })) fazer('Está em Conferir de novo', ...N.voltarNovo(n).ops);
}

/* --------------------------------------------------------------- conexões */
function abaConexoes(B) {
  const conf = new Map(R.conferirBancos(B).map((x) => [x.b.id, x])), h = hoje(), p = enderecoDaPlanilha(B);
  const linhaBanco = (b) => {
    const c = B.conta.get(b.conta), x = conf.get(b.id), usa = c && b.modo !== 'ignorar', velho = N.diasSemBuscar(b, h);
    const est = !usa ? (b.modo === 'ignorar' ? selo('', 'não usar') : selo('atencao', 'falta ligar')) : b.situacao === 'erro' ? selo('ruim', 'com problema') : velho > 3 ? selo('atencao', 'desatualizado') : selo('bom', 'em dia');
    return html`<button type="button" class="linha" data-a="ligar" data-id="${b.id}">${usa ? bolinha(c.cor) : html`<span class="figura">${icone(b.tipo === 'cartao' ? 'cartao' : 'banco')}</span>`}<span class="meio"><b>${nomeBanco(b)}</b><small>${usa ? `${c.nome} · ${MODOS.find(([k]) => k === (b.modo || 'perguntar'))[1].toLowerCase()}` : b.nome || ''}</small>${b.erro ? html`<small class="t-ruim">${b.erro}</small>` : ''}${x && Math.abs(x.dif) >= 0.05 ? html`<small>banco ${din(x.banco)}, app ${din(x.app)}</small>` : ''}</span><span class="dir">${est}${b.dados_de ? html`<small>dados de ${quando(String(b.dados_de).slice(0, 10))}</small>` : ''}</span></button>`;
  };
  return html`${B.bancos.length ? secao('Contas no Pluggy', html`<div class="grupo">${B.bancos.map(linhaBanco)}</div>`) : ''}
    ${(B.automacao.bancos || []).length ? secao('Chaves de acesso', html`<div class="grupo">${B.automacao.bancos.map((a) => { const d = diasEntre(h, a.vence); return html`<div class="linha"><span class="figura">${icone('cadeado')}</span><span class="meio"><b>${a.nome}</b><small>${plural(a.contas, 'banco', 'bancos')} · ${d < 0 ? 'venceu' : 'vale até'} ${dataBr(a.vence)}</small></span>${d < 15 ? selo(d < 0 ? 'ruim' : 'atencao', d < 0 ? 'vencida' : 'renovar') : selo('bom', 'válida')}</div>`; })}</div><p class="nota">As chaves ficam só na planilha, fora do app. Para renovar ou incluir um banco, crie um acesso no <a href="${PLUGGY}" target="_blank" rel="noopener noreferrer">Meu Pluggy</a> e cole em ${p ? html`<a href="${p}" target="_blank" rel="noopener noreferrer">Finanças › Conectar bancos</a>` : 'Finanças › Conectar bancos'}, na planilha.</p>`) : ''}
    ${secao('Suas regras', B.regras.length ? html`<div class="grupo">${B.regras.map((r) => html`<button type="button" class="linha" data-a="regra" data-id="${r.id}"><span class="figura">${icone('regra')}</span><span class="meio"><b>${r.acao === 'ignorar' ? 'Ignorar' : r.titulo || r.categoria}</b><small>quando tiver "${r.contem}"${r.categoria && r.acao !== 'ignorar' ? ' · ' + r.categoria : ''}</small></span>${icone('direita', 'seta')}</button>`)}</div>` : vazio('Ao conferir um lançamento, ligue "Lembrar para os próximos" e a regra aparece aqui.'))}`;
}
function palpite(B, b) {
  const cart = b.tipo === 'cartao', livres = B.contas.filter((c) => R.ativo(c) && (c.tipo === 'cartao') === cart && !B.bancos.some((x) => x.conta === c.id && x.id !== b.id)), n = norm(b.instituicao);
  return b.tipo === 'poupanca' ? '' : livres.find((c) => norm(c.banco || c.nome) && (n.includes(norm(c.banco || c.nome)) || norm(c.banco || c.nome).includes(n)))?.id || '';
}
function ligar(b) {
  const B = E.B, cart = b.tipo === 'cartao', F = { conta: b.conta || (b.modo === 'ignorar' ? '' : palpite(B, b)), desde: b.desde || hoje(), modo: b.modo && b.modo !== 'ignorar' ? b.modo : 'perguntar' };
  const f = folha({ titulo: nomeBanco(b), depois: mostrarFichaAtiva,
    corpo: () => html`<div class="folha-corpo">${b.erro ? html`<div class="faixa">${icone('alerta')}<p>${b.erro}</p></div>` : ''}<p class="par"><span>${cart ? 'Usado no cartão' : 'Saldo no banco'}</span><b class="v">${brl(num(b.saldo))}</b></p>
      <div class="campo"><span>${cart ? 'Qual cartão do app é este?' : 'Qual conta do app é esta?'}</span>${fichas('conta', [...opcoesContas(B, { cartoes: cart, contas: !cart }), ['', 'Não usar']], F.conta, { rola: false })}</div>
      ${F.conta ? html`${campo('Trazer lançamentos a partir de', html`<input id="f-desde" type="date" value="${F.desde}" min="${somaDias(hoje(), -90)}" max="${hoje()}" data-m="campo">`, 'O que já estiver no app é reconhecido e não entra de novo.')}
      <div class="campo"><span>Quando chegar um lançamento</span><div class="grupo">${MODOS.filter(([k]) => !cart || k !== 'ajuste').map(([k, nome, sub]) => html`<button type="button" class="linha escolha" role="radio" aria-checked="${F.modo === k}" data-a="ficha" data-k="modo" data-id="${k}"><span class="meio"><b>${nome}</b><small>${sub}</small></span><i></i></button>`)}</div></div>` : html`<p class="dica">O app não busca lançamentos desta ${cart ? 'fatura' : 'conta'}.</p>`}</div>${pe('Salvar')}`,
    acoes: { campo: (el) => { F.desde = el.value; }, ficha: (el) => { F[el.dataset.k] = el.dataset.id; f.desenhar(); },
      enviar: () => { try { enviar({ acao: 'salvarBancos', itens: [F.conta ? { id: b.id, conta: F.conta, desde: F.desde || hoje(), modo: F.modo } : { id: b.id, conta: '', modo: 'ignorar' }] }); f.fechar(); if (F.conta) buscar(); else aviso('Salvo'); } catch (e) { falha(e); } } } });
}
async function buscar() {
  if (buscando) return; buscando = true; comuns.redesenhar();
  try {
    const r = (await pedirAgora({ acao: 'buscarBancos' })).busca || {}, partes = [r.novos ? plural(r.novos, 'para conferir', 'para conferir') : '', r.lancados ? plural(r.lancados, 'lançado sozinho', 'lançados sozinhos') : ''].filter(Boolean);
    aviso(!r.ligado ? 'Nenhum banco conectado ainda' : r.erros?.length ? r.erros[0] : partes.join(', ') || 'Nada de novo nos bancos', { erro: !!r.erros?.length, tempo: 5000 });
  } catch (e) { falha(e); } finally { buscando = false; comuns.redesenhar(); }
}
comuns.buscarBancos = buscar;

function editarRegra(r) {
  const B = E.B, F = { contem: r.contem, titulo: r.titulo || '', categoria: r.categoria || '', acao: r.acao || 'lancar', veiculo: r.veiculo || '' }, vs = veiculosAtivos(B), comCategoria = !/^(transferencia|pagamento)$/.test(r.tipo || '');
  const f = folha({ titulo: 'Regra', depois: mostrarFichaAtiva, corpo: () => html`<div class="folha-corpo">${campo('Quando a descrição do banco tiver', texto('f-contem', F.contem, { max: 60 }))}<div class="campo"><span>O app deve</span>${fichas('acao', [['lancar', 'Lançar assim'], ['ignorar', 'Ignorar']], F.acao, { rola: false })}</div>
      ${F.acao === 'lancar' ? html`${campo('Nome no app', texto('f-titulo', F.titulo))}${comCategoria ? categoriasFichas(F, r.sentido === 'entrada' ? 'entrada' : 'despesa') : ''}${comCategoria && vs.length ? html`<div class="campo"><span>Veículo</span>${fichas('veiculo', [['', 'Nenhum'], ...vs.map((v) => [v.id, v.nome])], F.veiculo)}</div>` : ''}` : ''}</div>${pe('Salvar', html`<button type="button" class="btn perigo-leve so-icone" data-a="tirar" aria-label="Excluir regra">${icone('lixeira')}</button>`)}`,
    acoes: { campo: (el) => { F[el.id.slice(2)] = el.value; }, ficha: (el) => { F[el.dataset.k] = el.dataset.id; f.desenhar(); }, tirar: () => { if (fazer('Regra excluída', { acao: 'excluirRegras', ids: [r.id] })) f.fechar(); },
      enviar: () => { if (norm(F.contem).length < 3) return aviso('Use pelo menos 3 letras', { erro: true }); if (fazer('Regra salva', { acao: 'salvarRegras', itens: [{ id: r.id, contem: F.contem.trim(), titulo: F.titulo.trim(), categoria: F.categoria, acao: F.acao, veiculo: F.veiculo }] })) f.fechar(); } } });
}

/* --------------------------------------------------------------- importar */
function importar() {
  const B = E.B, F = { conta: '', fatura: '', lido: null, arquivo: null, erro: '', enviando: false }, cartao = () => R.ehCartao(B, F.conta);
  const ler = async () => { F.erro = ''; F.lido = null; if (!F.arquivo) return; try { F.lido = await lerArquivo(F.arquivo, cartao()); } catch (e) { F.erro = e.message; } f.desenhar(); };
  const f = folha({ titulo: 'Importar extrato', depois: mostrarFichaAtiva,
    corpo: () => { const L = F.lido, soma = (s) => L.itens.filter((i) => i.sentido === s).reduce((t, i) => t + i.valor, 0), auto = cartao() && L ? R.faturaDaCompra(B.conta.get(F.conta), L.itens.at(-1).data) : ''; return html`<div class="folha-corpo"><p class="texto">No app do banco, exporte o extrato ou a fatura em <b>OFX</b> ou <b>CSV</b>. O arquivo é lido aqui no aparelho.</p>
      <div class="campo"><span>De qual conta ou cartão?</span>${fichas('conta', opcoesContas(B), F.conta, { rola: false })}</div>
      ${F.conta ? html`<label class="btn leve largo arquivo">${icone('importar')}${F.arquivo ? F.arquivo.name : 'Escolher arquivo'}<input type="file" id="f-arquivo" accept=".ofx,.csv,.txt,text/csv,application/x-ofx" data-m="arquivo"></label>` : ''}${F.erro ? html`<p class="dica t-ruim">${F.erro}</p>` : ''}
      ${L ? html`<div class="grupo"><p class="linha par"><span>${plural(L.itens.length, 'lançamento', 'lançamentos')}</span><b>${dataCurta(L.itens[0].data)} a ${dataCurta(L.itens.at(-1).data)}</b></p><p class="linha par"><span>Saídas</span><b class="v">${brl(soma('saida'))}</b></p><p class="linha par"><span>Entradas</span><b class="v">${brl(soma('entrada'))}</b></p></div>
      ${cartao() ? campo('Fatura', lista('f-fatura', [['', 'Pela data de cada compra'], ...[-2, -1, 0, 1].map((k) => { const m = somaMes(auto, k); return [m, 'Tudo na de ' + nomeMes(m, true)]; })], F.fatura)) : ''}<p class="dica">O que já estiver no app é reconhecido. O resto fica em Conferir.</p>` : ''}</div>${pe(F.enviando ? 'Enviando…' : 'Importar', '')}`; },
    acoes: { ficha: (el) => { F.conta = el.dataset.id; F.fatura = ''; f.desenhar(); ler(); }, arquivo: (el) => { F.arquivo = el.files[0] || null; ler(); }, campo: (el) => { F.fatura = el.value; },
      enviar: async () => {
        if (!F.lido || F.enviando) return F.lido ? null : aviso(F.conta ? 'Escolha o arquivo' : 'Escolha a conta', { erro: true });
        F.enviando = true; f.desenhar(); const tot = { novos: 0, ja_estavam: 0, repetidos: 0 };
        try {
          for (let i = 0; i < F.lido.itens.length; i += 300) { const r = (await pedirAgora({ acao: 'importar', conta: F.conta, itens: F.lido.itens.slice(i, i + 300).map((x) => (F.fatura ? { ...x, fatura: F.fatura } : x)) })).busca; Object.keys(tot).forEach((k) => { tot[k] += r[k] || 0; }); }
          f.fechar(); location.hash = '#/bancos'; aviso(`${tot.novos} para conferir, ${tot.ja_estavam + tot.repetidos} já estavam no app`, { tempo: 6000 });
        } catch (e) { F.enviando = false; if (!f.foiFechada) f.desenhar(); falha(e); }
      } } });
}
