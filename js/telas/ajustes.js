// Mais, cadastros, lembretes, segurança e histórico de alterações.
import { html, brl, hoje, dataCurta, dataBr, haQuanto, norm, novoId, paraCampo, corOk, plural, num, diasEntre, nomeMes } from '../util.js';
import { icone } from '../icones.js';
import { E, VERSAO, antiga, esquecer, pedirAgora, preferir, trancar } from '../estado.js';
import * as R from '../regras.js';
import * as cofre from '../cofre.js';
import { montarConvite } from '../api.js';
import { diferenca } from '../fila.js';
import { novosParaConferir } from '../novos.js';
import { alertasVeiculos, TIPOS } from '../veiculos.js';
import { pedirPin } from './entrada.js';
import { enderecoDaPlanilha, nomeBanco } from './bancos.js';
import { comuns, folha, aviso, falha, fazer, confirmar, secao, vazio, din, bolinha, selo, figCat, fichas, campo, texto, numeroCampo, lista, chave, pe, abas, linhaIr, linhaAcao, opcoesContas, valorDe, mostrarFichaAtiva, valorao, categoriasFichas } from './pecas_lancar.js';

const CORES = ['#0B3B54', '#0D5B7D', '#1489B8', '#2DC6F0', '#2686EA', '#3D4FB8', '#820AD1', '#A64AE8', '#C2417F', '#C0392B', '#C2691C', '#B8860B', '#3FA110', '#4B5563'];
const cores = (F) => html`<div class="campo"><span>Cor</span><div class="cores">${[...new Set([corOk(F.cor), ...CORES])].map((c) => html`<button type="button" style="--c:${c}" aria-pressed="${corOk(F.cor).toLowerCase() === c.toLowerCase()}" data-a="ficha" data-k="cor" data-id="${c}" aria-label="Cor ${c}"></button>`)}</div></div>`;
const linhaFora = (url, ic, nome, sub) => html`<a class="linha" href="${url}" target="_blank" rel="noopener noreferrer"><span class="figura">${icone(ic)}</span><span class="meio"><b>${nome}</b>${sub ? html`<small>${sub}</small>` : ''}</span>${icone('direita', 'seta')}</a>`;
const conta = (n) => (n ? html`<span class="conta">${n}</span>` : '');

/* ------------------------------------------------------------------- mais */
export const mais = {
  titulo: 'Mais',
  desenhar() {
    const B = E.B, rev = alertasVeiculos(B).length, p = enderecoDaPlanilha(B), pl = R.totalPlano(B), bio = cofre.temPin();
    return html`<div class="colunas-pagina"><div>${secao('Dinheiro', html`<div class="grupo">${linhaIr('faturas', 'cartao', 'Faturas', 'Cada cartão, mês a mês')}${linhaIr('compromissos', 'agenda', 'Compromissos', 'Contas a pagar, empréstimos, fixas e parcelas')}${linhaIr('orcamentos', 'alvo', 'Limites por categoria', 'Quanto quer gastar em cada uma')}${linhaIr('planejadas', 'entra', 'Entradas planejadas', pl ? html`${din(pl)} por mês na projeção` : 'O que você espera receber por mês')}</div>`)}
    ${secao('Veículos', html`<div class="grupo">${linhaIr('veiculos', 'carro', 'Carro e moto', 'Abastecimento, óleo, revisões e histórico', conta(rev))}</div>`)}
    ${secao('No automático', html`<div class="grupo">${linhaIr('bancos', 'banco', 'Bancos', 'O que chegou, conexões e extratos', conta(novosParaConferir(B).length))}${linhaIr('lembretes', 'sino', 'Lembretes por e-mail', B.ajustes.lembrete_email ? 'Ligado' : 'Contas e revisões que estão para vencer')}</div>`)}</div><div>
    ${secao('Cadastros', html`<div class="grupo">${linhaIr('contas', 'cartao', 'Contas e cartões', plural(B.contas.filter(R.ativo).length, 'em uso', 'em uso'))}${linhaIr('categorias', 'etiqueta', 'Categorias', 'Nomes, ícones e cores')}</div>`)}
    ${secao('App', html`<div class="grupo">${linhaIr('seguranca', 'cadeado', 'Segurança', bio ? `PIN ligado${cofre.temBio() ? ', com rosto ou digital' : ''}` : 'PIN, aparelhos conectados e backup')}${p ? linhaFora(p, 'lista', 'Abrir a planilha', 'Os dados completos, no seu Google Drive') : ''}</div>
      <div class="cartao"><div class="campo"><span>Aparência</span>${fichas('tema', [['', 'Igual ao aparelho'], ['claro', 'Clara'], ['escuro', 'Escura']], E.ui.tema || '', { rola: false })}</div></div>`)}
    <p class="rodape-info">Finanças ${VERSAO} · planilha ${E.sinc.quando ? 'atualizada ' + haQuanto(new Date(E.sinc.quando).toISOString()) : 'ainda não atualizada nesta abertura'}</p></div></div>`;
  },
  acoes: { ficha: (el) => { preferir({ tema: el.dataset.id }); comuns.tema(); comuns.redesenhar(); } }
};

/* ------------------------------------------------------- contas e cartões */
export const contas = {
  titulo: 'Contas e cartões', volta: 'mais',
  desenhar() {
    const B = E.B, bloco = (ls) => html`<div class="grupo">${ls.map((c) => html`<button type="button" class="linha" data-a="conta" data-id="${c.id}">${bolinha(c.cor)}<span class="meio"><b>${c.nome}</b><small>${[c.titular, c.tipo === 'cartao' ? `fecha dia ${c.fechamento}, vence dia ${c.vencimento}` : c.data_saldo ? `saldo informado em ${dataCurta(c.data_saldo)}` : ''].filter(Boolean).join(' · ')}</small></span><span class="dir">${c.tipo === 'cartao' ? (c.limite ? html`<b class="v">${brl(c.limite)}</b><small>limite</small>` : '') : html`<b class="v">${brl(R.saldoConta(B, c))}</b>`}</span>${icone('direita', 'seta')}</button>`)}</div>`;
    const fora = B.contas.filter((c) => !R.ativo(c));
    return html`${secao('Contas', html`${bloco(R.contasCorrentes(B))}<div class="grupo">${linhaAcao('nova', 'mais', 'Adicionar conta', '', '', html`data-id="conta"`)}</div>`)}${secao('Cartões', html`${bloco(R.cartoes(B))}<div class="grupo">${linhaAcao('nova', 'mais', 'Adicionar cartão', '', '', html`data-id="cartao"`)}</div>`)}${fora.length ? secao('Fora de uso', bloco(fora)) : ''}`;
  },
  acoes: { conta: (el) => editarConta(E.B.conta.get(el.dataset.id)), nova: (el) => editarConta(null, el.dataset.id) }
};
function editarConta(c, tipo) {
  const B = E.B, cartao = (c?.tipo || tipo) === 'cartao', F = c ? { ...c, limite: c.limite ? paraCampo(c.limite) : '', saldo_inicial: paraCampo(c.saldo_inicial), fechamento: c.fechamento || '', vencimento: c.vencimento || '' } : { nome: '', banco: '', titular: '', cor: '#2686EA', fechamento: '', vencimento: '', conta_pagamento: '', limite: '', saldo_inicial: '', data_saldo: hoje() };
  const dia = (k) => html`<input id="f-${k}" inputmode="numeric" maxlength="2" value="${F[k]}" data-i="campo">`;
  const f = folha({ titulo: c ? c.nome : cartao ? 'Novo cartão' : 'Nova conta', depois: mostrarFichaAtiva,
    corpo: () => html`<div class="folha-corpo">${campo('Nome', texto('f-nome', F.nome, { ph: cartao ? 'Cartão do banco' : 'Conta do banco' }))}<div class="dois">${campo('Banco', texto('f-banco', F.banco))}${campo('De quem é', texto('f-titular', F.titular))}</div>
      ${cartao ? html`<div class="dois">${campo('Fecha no dia', dia('fechamento'))}${campo('Vence no dia', dia('vencimento'))}</div>${campo('Limite', numeroCampo('f-limite', F.limite, { prefixo: 'R$' }))}<div class="campo"><span>A fatura é paga pela conta</span>${fichas('conta_pagamento', [...opcoesContas(B, { cartoes: false }), ['', 'Não sei']], F.conta_pagamento)}</div>`
      : html`<div class="dois">${campo('Saldo no dia', html`<input id="f-data_saldo" type="date" value="${F.data_saldo}" data-m="campo">`)}${campo('Era de', numeroCampo('f-saldo_inicial', F.saldo_inicial, { prefixo: 'R$' }))}</div><p class="dica">O app soma tudo que aconteceu depois desse dia.${c ? ' Se o saldo não bate com o banco, use "Acertar saldo".' : ''}</p>`}
      ${cores(F)}${c ? html`<div class="grupo">${cartao ? '' : linhaAcao('acertar', 'alvo', 'Acertar saldo', 'Digite o que o banco mostra agora')}${linhaAcao('uso', 'papel', R.ativo(c) ? 'Tirar de uso' : 'Voltar a usar', R.ativo(c) ? 'Some das escolhas; os lançamentos continuam' : '')}</div>` : ''}</div>${pe()}`,
    acoes: { campo: (el) => { F[el.id.slice(2)] = el.value; }, ficha: (el) => { F[el.dataset.k] = el.dataset.id; f.desenhar(); }, acertar: () => comuns.saldo({ dataset: { id: c.id } }),
      uso: () => { if (fazer(R.ativo(c) ? 'Fora de uso' : 'Em uso de novo', { acao: 'salvarContas', itens: [{ id: c.id, ativo: R.ativo(c) ? 'não' : 'sim' }] })) f.fechar(); },
      enviar: () => {
        const o = { nome: F.nome.trim(), banco: F.banco.trim(), titular: F.titular.trim(), cor: corOk(F.cor), ...(cartao ? { fechamento: +F.fechamento || '', vencimento: +F.vencimento || '', conta_pagamento: F.conta_pagamento, limite: valorDe(F.limite) || '' } : { saldo_inicial: valorDe(F.saldo_inicial), data_saldo: F.data_saldo }) };
        if (!o.nome) return aviso('Dê um nome', { erro: true }); if (cartao && ![o.fechamento, o.vencimento].every((d) => d >= 1 && d <= 31)) return aviso('Informe os dias de fechamento e vencimento', { erro: true });
        const id = c?.id || (norm(o.nome).replace(/\W+/g, '_').replace(/^_|_$/g, '').slice(0, 24) + '_' + novoId('').slice(-4)), it = c ? diferenca(c, { id, ...o }) : { id, tipo: cartao ? 'cartao' : 'conta', ativo: 'sim', ...o };
        if (!it || fazer('Salvo', { acao: 'salvarContas', itens: [it] })) f.fechar();
      } } });
}

/* ------------------------------------------------------------- categorias */
let tipoCat = 'despesa';
export const categorias = {
  titulo: 'Categorias', volta: 'mais',
  desenhar() {
    const usos = {}; E.B.lanc.forEach((l) => { const k = (l.tipo === 'entrada' ? 'entrada' : 'despesa') + l.categoria; usos[k] = (usos[k] || 0) + 1; });
    return html`${abas([['despesa', 'Gastos'], ['entrada', 'Entradas']], tipoCat)}<div class="grupo">${E.B.categorias.filter((c) => c.tipo === tipoCat).map((c) => html`<button type="button" class="linha" data-a="categoria" data-id="${c.nome}">${figCat(c)}<span class="meio"><b>${c.nome}</b><small>${plural(usos[c.tipo + c.nome] || 0, 'lançamento', 'lançamentos')}${c.limite ? html` · limite ${din(c.limite)}` : ''}</small></span>${icone('direita', 'seta')}</button>`)}${linhaAcao('categoria', 'mais', 'Nova categoria')}</div>`;
  },
  acoes: { aba: (el) => { tipoCat = el.dataset.id; comuns.redesenhar(); }, categoria: (el) => editarCategoria(E.B.categorias.find((c) => c.nome === el.dataset.id && c.tipo === tipoCat)) }
};
const EMOJIS = ['🛒', '🍽️', '⛽', '🚗', '🏍️', '🚌', '🏠', '🧱', '💊', '📺', '📦', '🛍️', '🛡️', '🏦', '✈️', '💼', '🎓', '⚽', '🎁', '🐶', '👶', '✂️', '📱', '💡', '💧', '🎮', '🍺', '🙏', '💰', '📷', '🔁', '•'];
function editarCategoria(c) {
  const B = E.B, F = c ? { ...c, limite: c.limite ? paraCampo(c.limite) : '' } : { nome: '', icone: '🛒', cor: '#2686EA', limite: '' };
  const f = folha({ titulo: c ? c.nome : 'Nova categoria', corpo: () => html`<div class="folha-corpo">${campo('Nome', texto('f-nome', F.nome, { max: 40 }))}<div class="campo"><span>Ícone</span><div class="emojis">${[...new Set([F.icone, ...EMOJIS])].map((e) => html`<button type="button" aria-pressed="${e === F.icone}" data-a="ficha" data-k="icone" data-id="${e}">${e}</button>`)}</div></div>${cores(F)}
      ${tipoCat === 'despesa' ? campo('Limite por mês (opcional)', numeroCampo('f-limite', F.limite, { prefixo: 'R$' })) : ''}${c ? html`<div class="grupo">${linhaAcao('excluir', 'lixeira', 'Excluir categoria', 'Os lançamentos que já usam o nome não mudam')}</div>` : ''}</div>${pe()}`,
    acoes: { campo: (el) => { F[el.id.slice(2)] = el.value; }, ficha: (el) => { F[el.dataset.k] = el.dataset.id; f.desenhar(); }, excluir: () => { if (fazer('Categoria excluída', { acao: 'removerCategoria', nome: c.nome, tipo: c.tipo })) f.fechar(); },
      enviar: () => { const nome = F.nome.trim(); if (!nome) return aviso('Dê um nome', { erro: true }); if (nome !== c?.nome && B.categorias.some((x) => norm(x.nome) === norm(nome) && x.tipo === tipoCat && x !== c)) return aviso('Já existe uma categoria com esse nome', { erro: true });
        if (fazer('Salvo', { acao: 'salvarCategoria', item: { nome, tipo: tipoCat, cor: corOk(F.cor), icone: F.icone, ...(tipoCat === 'despesa' ? { limite: valorDe(F.limite) || '' } : {}) }, ...(c && c.nome !== nome ? { antes: { nome: c.nome } } : {}) })) f.fechar(); } } });
}

/* --------------------------------------------------- entradas planejadas */
export const planejadas = {
  titulo: 'Entradas planejadas', volta: 'mais',
  desenhar() {
    const B = E.B, J = R.baseMedias(B);
    return html`<p class="intro">Quanto você espera receber por mês. Serve só para a projeção do Painel: não entra no saldo nem no extrato.</p><section class="cartao destaque"><p class="rot">Esperado por mês</p><p class="grandao">${din(R.totalPlano(B))}</p><p class="nota">Média real dos últimos meses: ${din(J.mediaEnt)}</p></section>
    <div class="grupo">${B.plano.map((l) => html`<button type="button" class="linha" data-a="plano" data-id="${l.id}">${figCat(R.categoria(B, l.categoria, 'entrada'))}<span class="meio"><b>${l.descricao}</b><small>${[l.categoria, B.conta.get(l.conta)?.nome].filter(Boolean).join(' · ')}</small></span><span class="dir"><b class="v">${brl(l.valor)}</b></span></button>`)}${linhaAcao('plano', 'mais', 'Adicionar')}</div>`;
  },
  acoes: { plano: (el) => editarPlano(E.B.plano.find((l) => l.id === el.dataset.id)) }
};
function editarPlano(l) {
  const B = E.B, F = l ? { valor: paraCampo(l.valor), descricao: l.descricao, categoria: l.categoria, conta: l.conta } : { valor: '', descricao: '', categoria: '', conta: '' };
  const f = folha({ titulo: l ? 'Entrada planejada' : 'Nova entrada planejada', depois: mostrarFichaAtiva, corpo: () => html`<div class="folha-corpo">${valorao(F, 'Por mês')}${campo('O que é', texto('f-descricao', F.descricao, { ph: 'Salário, aluguel…' }))}${categoriasFichas(F, 'entrada')}<div class="campo"><span>Cai em</span>${fichas('conta', [['', 'Qualquer conta'], ...opcoesContas(B, { cartoes: false })], F.conta)}</div></div>${pe('Salvar', l ? html`<button type="button" class="btn perigo-leve so-icone" data-a="tirar" aria-label="Excluir">${icone('lixeira')}</button>` : '')}`,
    acoes: { campo: (el) => { F[el.id.slice(2)] = el.value; }, ficha: (el) => { F[el.dataset.k] = el.dataset.id; f.desenhar(); }, tirar: () => { if (fazer('Excluída', { acao: 'excluir', ids: [l.id] })) f.fechar(); },
      enviar: () => { const v = valorDe(F.valor); if (!(v > 0)) return aviso('Digite o valor', { erro: true }); if (!F.descricao.trim()) return aviso('Diga o que é', { erro: true });
        const o = { valor: v, descricao: F.descricao.trim(), categoria: F.categoria, conta: F.conta }, it = l ? diferenca(l, { id: l.id, ...o }) : { id: novoId('p'), tipo: 'plano', data: hoje(), obs: 'Entrada planejada (média mensal)', ...o }; if (!it || fazer('Salvo', { acao: 'salvar', itens: [it] })) f.fechar(); } } });
}

/* -------------------------------------------------------------- lembretes */
export const lembretes = {
  titulo: 'Lembretes por e-mail', volta: 'mais',
  desenhar() {
    const a = E.B.ajustes, F = lembretes.F || { email: a.lembrete_email || '', dias: a.lembrete_dias || '2' }; lembretes.F = F;
    return html`<p class="intro">Todo dia de manhã a planilha confere o que está para vencer e manda um e-mail só quando houver algo: contas, faturas, revisões do carro e da moto e lançamentos do banco esperando você.</p>
    <form class="cartao" data-enviar="gravar" novalidate>${campo('E-mail', html`<input id="f-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" value="${F.email}" data-i="campo" maxlength="200">`, 'Até três, separados por vírgula')}${campo('Avisar com quantos dias de antecedência', lista('f-dias', [0, 1, 2, 3, 5, 7, 10].map((d) => [d, d ? plural(d, 'dia', 'dias') : 'só no dia']), F.dias))}
      <div class="acoes-topo"><button type="submit" class="btn">Salvar</button>${a.lembrete_email ? html`<button type="button" class="btn leve" data-a="desligar">Desligar</button>` : ''}</div></form><p class="nota">O e-mail sai da sua própria conta Google e só vai para os endereços acima.</p>`;
  },
  sair: () => { lembretes.F = null; },
  acoes: { campo: (el) => { lembretes.F[el.id.slice(2)] = el.value; }, desligar: () => { lembretes.F = null; fazer('Lembretes desligados', { acao: 'salvarAjustes', itens: { lembrete_email: '' } }); },
    gravar: () => { const { dias } = lembretes.F, ls = lembretes.F.email.split(',').map((x) => x.trim()).filter(Boolean), email = ls.join(', '); if (!ls.length || ls.length > 3 || !ls.every((x) => /^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(x))) return aviso('Confira o e-mail', { erro: true }); fazer('Lembretes ligados', { acao: 'salvarAjustes', itens: { lembrete_email: email, lembrete_dias: String(dias) } }); } }
};

/* -------------------------------------------------------------- segurança */
let bioDa = null;
export const seguranca = {
  titulo: 'Segurança', volta: 'mais',
  desenhar() {
    const B = E.B, au = B.automacao, pin = cofre.temPin(), meu = E.cfg?.id, p = enderecoDaPlanilha(B); if (bioDa === null) cofre.bioPossivel().then((x) => { bioDa = x; if (x) comuns.redesenhar(); });
    return html`<div class="colunas-pagina"><div>${secao('Neste aparelho', html`<div class="grupo">${pin ? html`${linhaAcao('trancar', 'cadeado', 'Bloquear agora')}${linhaAcao('trocarPin', 'girar', 'Trocar o PIN')}
        ${bioDa || cofre.temBio() ? chave('bio', cofre.temBio(), 'Abrir com rosto ou digital', 'O PIN continua valendo') : ''}<div class="linha"><span class="meio"><b>Bloquear sozinho</b><small>sem uso ou em segundo plano</small></span>${lista('f-min', [[1, '1 min'], [5, '5 min'], [15, '15 min'], [60, '1 hora']], cofre.minutos(), { m: 'minutos' })}</div>${linhaAcao('tirarPin', 'fechar', 'Tirar o PIN')}`
      : linhaAcao('criarPin', 'cadeado', 'Criar um PIN de 6 números', 'O app pede o PIN ao abrir e guarda tudo cifrado neste aparelho')}</div>`)}
    ${secao('Aparelhos conectados', html`<div class="grupo">${B.aparelhos.map((a) => html`<div class="linha"><span class="figura">${icone('celular')}</span><span class="meio"><b>${a.nome}</b><small>${a.id === meu ? 'este aparelho' : 'usado ' + haQuanto(a.uso)} · desde ${dataBr(String(a.criado).slice(0, 10))}</small></span>${a.id === meu ? html`<button type="button" class="btn mini" data-a="renomear">Renomear</button>` : html`<button type="button" class="btn mini perigo-leve" data-a="remover" data-id="${a.id}">Desligar</button>`}</div>`)}${antiga() ? '' : linhaAcao('convidar', 'mais', 'Conectar outro aparelho', 'Gera um convite que vale 30 minutos e serve uma vez')}</div>
      ${B.codigo_antigo && !antiga() ? html`<div class="faixa">${icone('alerta')}<p><b>O código antigo ainda funciona.</b> Quem tiver aquele código entra sem convite. Depois que todos os aparelhos aparecerem na lista acima, desative.<br><button type="button" class="btn mini" data-a="desativar">Desativar o código antigo</button></p></div>` : ''}${au.recusados > 5 ? html`<p class="nota">A planilha já recusou ${plural(au.recusados, 'tentativa', 'tentativas')} de acesso com chave errada.</p>` : ''}`)}</div><div>
    ${secao('Backup e rotina', html`<div class="grupo"><div class="linha"><span class="figura">${icone('historico')}</span><span class="meio"><b>Backup diário</b><small>${au.backup ? 'último ' + haQuanto(au.backup) : 'ainda não feito'} · guarda 30 dias no Drive</small></span>${selo(au.backup && diasEntre(String(au.backup).slice(0, 10), hoje()) < 3 ? 'bom' : 'atencao', au.backup && diasEntre(String(au.backup).slice(0, 10), hoje()) < 3 ? 'em dia' : 'conferir')}</div>
      <div class="linha"><span class="figura">${icone('girar')}</span><span class="meio"><b>Rotina automática</b><small>${au.ligada ? (au.rotina ? 'última ' + haQuanto(au.rotina) : 'começa amanhã às 6h') : 'desligada: na planilha, menu Finanças › Preparar'}</small>${au.erro ? html`<small class="t-ruim">${au.erro}</small>` : ''}</span>${selo(!au.ligada ? 'atencao' : au.erro ? 'ruim' : 'bom', !au.ligada ? 'desligada' : au.erro ? 'com erro' : 'ligada')}</div>
      ${linhaIr('historico', 'lista', 'Histórico de alterações', 'Quem mudou o quê, com o valor de antes')}${p ? linhaFora(p, 'link', 'Abrir a planilha') : ''}</div>`)}
    ${secao('Sair', html`<div class="grupo">${linhaAcao('sair', 'sair', 'Desconectar este aparelho', 'Apaga os dados daqui; a planilha não muda')}</div>`)}</div></div>`;
  },
  acoes: {
    trancar: () => { trancar(); comuns.inicioDoApp(); }, minutos: (el) => { cofre.definirMinutos(+el.value); aviso('Salvo'); }, criarPin: () => criarPin(), trocarPin: () => trocarPin(), tirarPin: () => tirarPin(),
    virar: () => ligarBio(), convidar: () => convidar(), renomear: () => renomear(),
    remover: async (el) => { const a = E.B.aparelhos.find((x) => x.id === el.dataset.id); if (await confirmar({ titulo: `Desligar ${a.nome}?`, texto: 'Ele perde o acesso na hora e apaga os dados guardados assim que abrir.', sim: 'Desligar', perigo: true })) agora({ acao: 'removerAparelho', id: a.id }, 'Aparelho desligado'); },
    desativar: async () => { if (await confirmar({ titulo: 'Desativar o código antigo?', texto: 'Aparelhos que não estão na lista vão precisar de um convite para entrar de novo.', sim: 'Desativar' })) agora({ acao: 'desativarCodigo' }, 'Código antigo desativado'); },
    sair: async () => {
      if (!(await confirmar({ titulo: 'Desconectar?', texto: E.fila.length ? `Atenção: ${plural(E.fila.length, 'alteração ainda não foi enviada', 'alterações ainda não foram enviadas')} e vai se perder.` : 'Para voltar você vai precisar de um convite de outro aparelho, ou do código que a planilha mostra.', sim: 'Desconectar', perigo: true }))) return;
      try { if (E.cfg.id) await pedirAgora({ acao: 'removerAparelho', id: E.cfg.id }); } catch { /* sem internet: some daqui do mesmo jeito */ } esquecer(true); comuns.inicioDoApp();
    }
  }
};
async function agora(corpo, msg) { try { const d = await pedirAgora(corpo); aviso(msg); return d; } catch (e) { falha(e); return null; } }
const ERRO_PIN = { espere: 'Muitas tentativas. Espere um pouco.', errado: 'PIN errado' };
function criarPin() {
  let primeiro = '';
  const passo = () => pedirPin({ titulo: primeiro ? 'Repita o PIN' : 'Escolha um PIN', texto: primeiro ? 'Só para ter certeza' : '6 números que você vai lembrar. Se esquecer, é preciso conectar o aparelho de novo.', cancelar: true, pronto: async (pin) => {
    if (!primeiro) { if (!cofre.pinOk(pin)) throw new Error('Fácil demais. Evite sequências e números repetidos.'); primeiro = pin; setTimeout(passo); return; }
    if (pin !== primeiro) { primeiro = ''; setTimeout(passo, 700); throw new Error('Não ficou igual. Vamos de novo.'); }
    await cofre.criarPin(pin); aviso('PIN criado. Os dados deste aparelho agora ficam cifrados.', { tempo: 5000 }); comuns.redesenhar();
    setTimeout(async () => { if (await cofre.bioPossivel() && await confirmar({ titulo: 'Abrir com rosto ou digital?', texto: 'Mais rápido no dia a dia. O PIN continua valendo.', sim: 'Usar', nao: 'Só o PIN' })) ativarBio(pin); }); // depois que o teclado sair da tela
  } });
  passo();
}
comuns.criarPin = criarPin;
async function ativarBio(pin) { try { await cofre.ligarBio(pin); aviso('Pronto: da próxima vez, abra com rosto ou digital'); } catch (e) { falha(new Error(e.message === 'sem_suporte' ? 'Este aparelho não permite usar o rosto ou a digital aqui. O PIN continua valendo.' : ERRO_PIN[e.message] || 'Não deu certo. O PIN continua valendo.')); } comuns.redesenhar(); }
function ligarBio() { if (cofre.temBio()) { cofre.desligarBio(); aviso('Desligado'); return comuns.redesenhar(); } pedirPin({ titulo: 'Confirme o PIN', cancelar: true, pronto: async (pin) => { await ativarBio(pin); } }); }
function trocarPin() {
  pedirPin({ titulo: 'PIN atual', cancelar: true, pronto: async (antigo) => { await cofre.abrir(antigo).catch((e) => { throw new Error(ERRO_PIN[e.message] || 'PIN errado'); });
    setTimeout(() => pedirPin({ titulo: 'PIN novo', texto: '6 números, sem sequências', cancelar: true, pronto: async (novo) => { if (!cofre.pinOk(novo)) throw new Error('Fácil demais. Evite sequências e números repetidos.'); await cofre.trocarPin(antigo, novo); aviso('PIN trocado'); } })); } });
}
function tirarPin() { pedirPin({ titulo: 'Confirme o PIN', texto: 'Sem o PIN, quem abrir este aparelho vê os dados.', cancelar: true, pronto: async (pin) => { await cofre.tirarPin(pin).catch((e) => { throw new Error(ERRO_PIN[e.message] || 'PIN errado'); }); aviso('PIN removido'); comuns.redesenhar(); } }); }
function renomear() {
  const F = { nome: E.cfg.nome || '' }, f = folha({ titulo: 'Nome deste aparelho', classe: 'pequena', corpo: () => html`<div class="folha-corpo">${campo('Nome', texto('f-nome', F.nome, { max: 40, ph: 'iPhone da Ana' }), 'Aparece no histórico de alterações')}</div>${pe()}`,
    acoes: { campo: (el) => { F.nome = el.value; }, enviar: async () => { const nome = F.nome.trim(); if (!nome) return; try { const d = await pedirAgora({ acao: 'registrarAparelho', nome }); E.cfg = { ...E.cfg, nome: d.nome }; await cofre.guardar('cfg', E.cfg); f.fechar(); await pedirAgora({ acao: 'ler' }); aviso('Salvo'); } catch (e) { falha(e); } } } });
}
async function convidar() {
  const d = await agora({ acao: 'convidar' }, 'Convite criado'); if (!d) return; const link = montarConvite(E.cfg.u, d.convite);
  const f = folha({ titulo: 'Convite', corpo: () => html`<div class="folha-corpo"><ol class="passos"><li>No outro aparelho, abra o app. No iPhone, primeiro use <b>Compartilhar › Adicionar à Tela de Início</b> e abra pelo ícone.</li><li>Cole este convite na tela de entrada.</li></ol><textarea id="f-link" class="codigo" rows="4" readonly>${link}</textarea><p class="dica">Vale por ${d.minutos} minutos e serve uma vez só. Mande apenas para quem pode ver tudo.</p></div>
      <footer class="folha-pe">${navigator.share ? html`<button type="button" class="btn leve" data-a="mandar">Enviar</button>` : ''}<button type="submit" class="btn">Copiar</button></footer>`,
    acoes: { mandar: () => navigator.share({ title: 'Convite do Finanças', text: link }).catch(() => {}), enviar: async () => { try { await navigator.clipboard.writeText(link); aviso('Copiado'); } catch { f.el.querySelector('#f-link').select(); aviso('Selecione e copie', { erro: true }); } } } });
}

/* -------------------------------------------------------------- histórico */
const ACOES = { criou: 'criou', alterou: 'mudou', excluiu: 'excluiu', conectou: 'conectou', removeu: 'desligou', convidou: 'criou um convite', desativou: 'desativou', importou: 'importou extrato', buscou: 'buscou nos bancos', renovou: 'renovou contas fixas', marcou: 'marcou contas fixas', mais: 'fez mais' };
const CAMPOS = { valor: 'valor', data: 'data', descricao: 'nome', categoria: 'categoria', conta: 'conta', destino: 'destino', fatura: 'fatura', obs: 'observação', situacao: 'situação', veiculo: 'veículo', km: 'km', litros: 'litros', saldo_inicial: 'saldo inicial', nome: 'nome', limite: 'limite', modo: 'modo', local: 'local', bandeira: 'bandeira', ativo: 'em uso', cor: 'cor', fechamento: 'dia do fechamento', vencimento: 'dia do vencimento', data_saldo: 'dia do saldo', proxima_km: 'próxima (km)', proxima_data: 'próxima (data)', combustivel: 'combustível', servicos: 'serviços', titulo: 'nome', cada_km: 'a cada km', cada_meses: 'a cada meses', repete: 'repetição', banco_id: 'ligação com o banco' };
const AJUSTES = { lembrete_email: 'e-mail dos lembretes', lembrete_dias: 'dias de aviso dos lembretes' };
// Nome do que mudou, para a frase "Ana mudou …". `o` junta o antes e o depois.
function nomeDoItem(B, h, o) {
  const achar = (ls) => ({ ...ls.find((x) => x.id === h.id), ...o });
  if (h.aba === 'VeiculosRegistros') { const r = achar(B.registros); return [(TIPOS[r.tipo]?.nome || 'Registro').toLowerCase(), r.local || r.descricao].filter(Boolean).join(', '); }
  if (h.aba === 'VeiculosRevisoes') return 'revisão ' + (achar(B.revisoes).nome || '');
  if (h.aba === 'Bancos' && h.id) { const b = B.bancos.find((x) => x.id === h.id); return 'conexão ' + (b ? nomeBanco(b) : ''); }
  if (h.aba === 'BancosRegras') { const r = achar(B.regras); return 'regra ' + (r.titulo || r.contem || ''); }
  if (h.aba === 'Categorias') return 'categoria ' + (o.nome || h.id);
  return o.descricao || o.nome || o.titulo || B.porId.get(h.id)?.descricao || B.veiculos.find((v) => v.id === h.id)?.nome || B.conta.get(h.id)?.nome || '';
}
const lerObj = (s) => { try { const o = JSON.parse(s); return o && typeof o === 'object' ? o : null; } catch { return null; } };
export const historico = {
  titulo: 'Histórico de alterações', volta: 'seguranca',
  entrar: async () => { historico.itens = null; historico.erro = ''; try { historico.itens = await pedirAgora({ acao: 'historico', limite: 200 }); } catch (e) { historico.erro = e.message; } comuns.redesenhar(); },
  desenhar() {
    const B = E.B, ls = historico.itens; if (historico.erro) return vazio(historico.erro, html`<button type="button" class="btn" data-a="denovo">Tentar de novo</button>`); if (!ls) return html`<p class="vazio">Carregando…</p>`; if (!ls.length) return vazio('Nenhuma alteração registrada ainda.');
    const valor = (k, v) => (v === '' || v === undefined ? 'vazio' : /^(valor|limite|saldo_inicial)$/.test(k) ? brl(num(v)) : /^(conta|destino)$/.test(k) ? B.conta.get(v)?.nome || v : k === 'veiculo' ? B.veiculos.find((x) => x.id === v)?.nome || v : k === 'data' ? dataBr(v) : k === 'fatura' && /^\d{4}-\d{2}$/.test(v) ? nomeMes(v) : String(v)), g = new Map();
    ls.forEach((h) => { const d = new Date(h.quando).toLocaleDateString('sv'); g.set(d, [...(g.get(d) || []), h]); });
    const item = (h) => { const a = lerObj(h.antes), d = lerObj(h.depois), aj = h.aba === 'Ajustes' && d, quem = aj ? AJUSTES[h.id] || h.id : nomeDoItem(B, h, { ...a, ...d }) || (!a && h.antes) || '';
      const mud = aj ? `${a?.valor || 'vazio'} → ${d.valor || 'vazio'}` : h.acao === 'alterou' && a && d ? Object.keys(d).filter((k) => CAMPOS[k] && String(a[k] ?? '') !== String(d[k] ?? '')).slice(0, 4).map((k) => `${CAMPOS[k]}: ${valor(k, a[k])} → ${valor(k, d[k])}`).join(' · ') : (a || d)?.valor ? brl(num((d || a).valor)) : !d ? h.depois : '';
      return html`<div class="linha"><span class="meio"><b>${h.quem} ${aj ? 'mudou' : ACOES[h.acao] || h.acao}${quem ? ` ${quem}` : ''}</b>${mud ? html`<small class="v quebra">${mud}</small>` : ''}</span><span class="dir"><small>${new Date(h.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></span></div>`; };
    return html`${[...g].map(([d, l]) => html`<h3 class="dia-titulo"><span>${dataBr(d)}</span></h3><div class="grupo">${l.map(item)}</div>`)}<p class="nota centro">As últimas ${ls.length}. O restante está na aba Historico da planilha, e o que foi excluído fica na aba Lixeira.</p>`;
  },
  acoes: { denovo: () => historico.entrar() }
};
