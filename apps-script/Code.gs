/**
 * Finanças — backend (Google Apps Script ligado à planilha) · versão 3
 *
 * A planilha é o banco de dados. Este script oferece uma API em JSON para o app
 * e faz sozinho, uma vez por dia: backup, busca nos bancos (Pluggy), renovação das
 * contas fixas e lembretes. Senhas e chaves ficam só nas Propriedades do Script:
 * nunca na planilha, no app ou no código publicado.
 *
 * Depois de colar este arquivo:
 *   1. rode preparar()  (aqui no editor ou pelo menu "Finanças" da planilha);
 *   2. Implantar › Gerenciar implantações › editar (lápis) › Nova versão › Implantar.
 */

var API = 3;

/* ===================================================================== abas */

var ABAS = {
  Contas: ['id', 'nome', 'tipo', 'banco', 'titular', 'fechamento', 'vencimento', 'conta_pagamento',
           'saldo_inicial', 'data_saldo', 'cor', 'ativo', 'limite'],
  Categorias: ['nome', 'tipo', 'cor', 'icone', 'limite'],
  Lancamentos: ['id', 'data', 'tipo', 'descricao', 'categoria', 'valor', 'conta', 'destino', 'parcela',
                'parcelas', 'grupo', 'fatura', 'origem', 'obs', 'criado_em',
                'veiculo', 'repete', 'situacao', 'banco_id', 'autor', 'atualizado_em'],
  Veiculos: ['id', 'nome', 'tipo', 'marca', 'modelo', 'ano', 'placa', 'combustivel', 'tanque', 'km_inicial',
             'cor', 'ativo', 'obs', 'atualizado_em'],
  VeiculosRegistros: ['id', 'veiculo', 'data', 'tipo', 'km', 'valor', 'descricao', 'local', 'bandeira',
                      'combustivel', 'litros', 'preco_litro', 'tanque_cheio', 'servicos', 'proxima_km',
                      'proxima_data', 'lancamento', 'obs', 'autor', 'criado_em', 'atualizado_em'],
  VeiculosRevisoes: ['id', 'veiculo', 'nome', 'cada_km', 'cada_meses', 'base_km', 'base_data', 'ativo', 'atualizado_em'],
  Bancos: ['id', 'acesso', 'item', 'instituicao', 'nome', 'tipo', 'final', 'conta', 'desde', 'modo', 'saldo',
           'limite', 'disponivel', 'vencimento', 'situacao', 'erro', 'dados_de', 'atualizado_em'],
  BancosNovos: ['id', 'conta', 'data', 'descricao', 'valor', 'sentido', 'status', 'tipo', 'titulo', 'categoria',
                'destino', 'parcela', 'parcelas', 'fatura', 'veiculo', 'confianca', 'motivo', 'par', 'situacao',
                'lancamento', 'provedor_id', 'origem', 'visto_em', 'atualizado_em'],
  BancosRegras: ['id', 'contem', 'sentido', 'tipo', 'titulo', 'categoria', 'destino', 'veiculo', 'acao', 'atualizado_em'],
  Ajustes: ['chave', 'valor'],
  Historico: ['quando', 'quem', 'acao', 'aba', 'id', 'antes', 'depois']
};
var CHAVE = { Ajustes: 'chave' }; // nas outras abas a chave é "id"

// Colunas numéricas; todas as outras são guardadas como texto (assim o Sheets não transforma "2026-11" em data).
var NUMERICAS = ['valor', 'parcela', 'parcelas', 'fechamento', 'vencimento', 'saldo_inicial', 'limite', 'ano', 'tanque',
                 'km_inicial', 'km', 'litros', 'preco_litro', 'proxima_km', 'cada_km', 'cada_meses', 'base_km', 'saldo',
                 'disponivel', 'confianca'];
var DATAS = ['data', 'data_saldo', 'base_data', 'proxima_data', 'desde'];

// Como cada campo é conferido antes de gravar. Lista = só esses valores.
var ESQUEMA = {
  Contas: { id: 'id', nome: 'txt!', tipo: ['conta', 'cartao'], banco: 'txt', titular: 'txt', fechamento: 'dia', vencimento: 'dia',
            conta_pagamento: 'id', saldo_inicial: 'num', data_saldo: 'data', cor: 'cor', ativo: ['sim', 'não', 'nao', ''], limite: 'num' },
  Categorias: { nome: 'txt!', tipo: ['despesa', 'entrada'], cor: 'cor', icone: 'txt', limite: 'num' },
  Lancamentos: { id: 'id', data: 'data!', tipo: ['despesa', 'entrada', 'pagamento', 'transferencia', 'plano'], descricao: 'txt',
                 categoria: 'txt', valor: 'num!', conta: 'conta', destino: 'conta', parcela: 'int', parcelas: 'int', grupo: 'id',
                 fatura: 'mes', origem: 'txt', obs: 'txt', criado_em: 'txt', veiculo: 'veiculo', repete: ['', 'mensal'],
                 situacao: ['', 'pendente'], banco_id: 'txt' },
  Veiculos: { id: 'id', nome: 'txt!', tipo: ['carro', 'moto', 'outro'], marca: 'txt', modelo: 'txt', ano: 'int', placa: 'txt',
              combustivel: 'txt', tanque: 'num', km_inicial: 'num', cor: 'cor', ativo: ['sim', 'não', 'nao', ''], obs: 'txt' },
  VeiculosRegistros: { id: 'id', veiculo: 'veiculo!', data: 'data!',
                       tipo: ['abastecimento', 'oleo', 'manutencao', 'pneu', 'lavagem', 'documento', 'seguro', 'multa', 'pedagio', 'acessorio', 'outro'],
                       km: 'num', valor: 'num', descricao: 'txt', local: 'txt', bandeira: 'txt', combustivel: 'txt', litros: 'num',
                       preco_litro: 'num', tanque_cheio: ['', 'sim', 'não'], servicos: 'txt', proxima_km: 'num', proxima_data: 'data',
                       lancamento: 'id', obs: 'txt', criado_em: 'txt' },
  VeiculosRevisoes: { id: 'id', veiculo: 'veiculo!', nome: 'txt!', cada_km: 'num', cada_meses: 'num', base_km: 'num', base_data: 'data',
                      ativo: ['sim', 'não', ''] },
  Bancos: { id: 'id', conta: 'conta', desde: 'data', modo: ['', 'ignorar', 'perguntar', 'automatico', 'ajuste'] },
  BancosNovos: { id: 'id', situacao: ['novo', 'lancado', 'ignorado'], lancamento: 'id' },
  BancosRegras: { id: 'id', contem: 'txt!', sentido: ['', 'saida', 'entrada'], tipo: ['', 'despesa', 'entrada', 'pagamento', 'transferencia'],
                  titulo: 'txt', categoria: 'txt', destino: 'conta', veiculo: 'veiculo', acao: ['lancar', 'ignorar'] }
};
var AJUSTES_PERMITIDOS = ['lembrete_email', 'lembrete_dias'];

var MAX_ITENS = 500, MAX_TEXTO = 500, MESES_A_FRENTE = 12;

/* ================================================================ preparação */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Finanças')
    .addItem('Preparar / atualizar a planilha', 'preparar')
    .addItem('Mostrar código para conectar o app', 'mostrarCodigo')
    .addSeparator()
    .addItem('Conectar bancos (Pluggy)…', 'conectarBancos')
    .addItem('Buscar nos bancos agora', 'buscarAgora')
    .addSeparator()
    .addItem('Fazer backup agora', 'backupAgora')
    .addItem('Trocar o código de acesso', 'trocarToken')
    .addToUi();
}

// Pode rodar quantas vezes quiser: cria o que falta, não apaga nem reordena nada.
function preparar() {
  var ss = SpreadsheetApp.getActive(), feito = [];
  if (ss.getSheetByName('Lancamentos')) {
    try { backupDiario(); feito.push('Backup feito antes de mexer (pasta "' + PASTA_BACKUP + '" do Drive)'); }
    catch (e) { feito.push('Atenção: não consegui fazer o backup (' + e.message + ')'); }
  }
  comTrava_(function () {
    Object.keys(ABAS).forEach(function (nome) {
      var novas = garantirAba_(ss, nome);
      if (novas) feito.push(novas);
    });
    completarLixeira_(ss);
    var padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Planilha1');
    if (padrao && ss.getSheets().length > 1 && padrao.getLastRow() === 0) ss.deleteSheet(padrao);

    if (!props_().TOKEN && !aparelhos_().length) guardar_('TOKEN', typeof TOKEN_INICIAL === 'undefined' ? chaveNova_() : TOKEN_INICIAL);
    importarIniciais_(ss);
    MEMORIA_ = {};
    completarIds_();
    var n = marcarRecorrentes_();
    if (n) feito.push(n + ' lançamentos marcados como conta fixa mensal');
    n = renovarRecorrentes_();
    if (n) feito.push(n + ' lançamentos futuros de contas fixas criados');
  });
  ligarAutomacao_();
  feito.push('Rotina diária ligada (backup, bancos e contas fixas)');
  avisar_('Planilha pronta', feito.join('\n') + '\n\nAgora publique: Extensões › Apps Script › Implantar › Gerenciar implantações › lápis › Nova versão › Implantar.');
}
function configurar() { preparar(); }        // nome antigo
function ativarBackup() { preparar(); }      // nome antigo

// Cria a aba se não existir e acrescenta no fim as colunas que faltarem.
function garantirAba_(ss, nome) {
  var cab = ABAS[nome], sh = ss.getSheetByName(nome), feito = '';
  if (!sh) { sh = ss.insertSheet(nome); feito = 'Aba ' + nome + ' criada'; }
  var atual = sh.getLastRow() ? sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String) : [];
  while (atual.length && !atual[atual.length - 1]) atual.pop();
  var faltam = cab.filter(function (c) { return atual.indexOf(c) < 0; });
  if (!faltam.length) return feito;
  var ini = atual.length + 1, precisa = atual.length + faltam.length;
  if (sh.getMaxColumns() < precisa) sh.insertColumnsAfter(sh.getMaxColumns(), precisa - sh.getMaxColumns());
  sh.getRange(1, ini, 1, faltam.length).setValues([faltam]).setFontWeight('bold').setBackground('#EEF1F5');
  sh.setFrozenRows(1);
  faltam.forEach(function (c, i) {
    if (NUMERICAS.indexOf(c) < 0) sh.getRange(2, ini + i, sh.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  return feito || 'Aba ' + nome + ': colunas ' + faltam.join(', ');
}

function completarLixeira_(ss) {
  var sh = ss.getSheetByName('Lixeira');
  if (!sh || !sh.getLastRow()) return;
  var atual = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  var faltam = ABAS.Lancamentos.filter(function (c) { return atual.indexOf(c) < 0; });
  if (!faltam.length) return;
  var precisa = atual.length + faltam.length;
  if (sh.getMaxColumns() < precisa) sh.insertColumnsAfter(sh.getMaxColumns(), precisa - sh.getMaxColumns());
  sh.getRange(1, atual.length + 1, 1, faltam.length).setValues([faltam]).setFontWeight('bold').setBackground('#EEF1F5');
}

// Primeira instalação: importa DADOS_INICIAIS se houver um arquivo com eles e a aba estiver vazia.
function importarIniciais_(ss) {
  if (typeof DADOS_INICIAIS === 'undefined') return;
  Object.keys(DADOS_INICIAIS).forEach(function (nome) {
    var sh = ss.getSheetByName(nome), linhas = DADOS_INICIAIS[nome];
    if (!sh || sh.getLastRow() > 1 || !linhas.length) return;
    sh.getRange(2, 1, linhas.length, linhas[0].length).setValues(linhas);
  });
}

function avisar_(titulo, texto) {
  try { SpreadsheetApp.getUi().alert(titulo, texto, SpreadsheetApp.getUi().ButtonSet.OK); }
  catch (e) { Logger.log(titulo + '\n\n' + texto); } // rodou pelo editor, sem a planilha aberta
}

/* ======================================================================= API */

// Abrir o endereço no navegador não mostra nada: os dados só saem por POST, com a chave no corpo.
function doGet() { return json_({ ok: false, erro: 'Atualize o app', api: API }); }

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    if (req.acao === 'entrar') return json_({ ok: true, dados: comTrava_(function () { return entrar_(req); }) });
    var quem = autorizar_(req.token);
    if (req.acao === 'ler') return json_({ ok: true, dados: dados_(quem, req.enxuto) });
    if (req.acao === 'historico') return json_({ ok: true, dados: ultimosDoHistorico_(req.limite) });
    if (req.acao === 'buscarBancos') {
      RESULTADO_ = sincronizarBancos_(quem.nome); // tem a própria trava: a busca na internet fica fora dela
      return json_({ ok: true, dados: dados_(quem, req.enxuto) });
    }
    var saida = comTrava_(function () {
      if (req.acao === 'lote') return { ok: true, resultados: lote_(lista_(req.ops), quem), dados: dados_(quem, req.enxuto) };
      var extra = executar_(req.acao, req, quem);
      return { ok: true, dados: extra || dados_(quem, req.enxuto) };
    });
    return json_(saida);
  } catch (err) {
    return json_({ ok: false, erro: String(err && err.message || err) });
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function comTrava_(fn) {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(25000)) throw new Error('ocupado');
  MEMORIA_ = {}; PROPS_ = null;
  try { var r = fn(); descarregar_(); gravarHistorico_(); SpreadsheetApp.flush(); return r; }
  finally { trava.releaseLock(); }
}

// Várias operações num pedido só (é assim que o app envia o que ficou guardado sem internet).
// Uma operação com problema não impede as outras.
function lote_(ops, quem) {
  var saida = ops.map(function (op) {
    try { executar_(op.acao, op, quem); return { ok: true }; }
    catch (err) { return { ok: false, erro: String(err && err.message || err) }; }
  });
  return saida;
}

function executar_(acao, req, quem) {
  switch (acao) {
    case 'salvar':             gravar_('Lancamentos', validar_('Lancamentos', req.itens), quem); return;
    case 'excluir':            excluir_('Lancamentos', lista_(req.ids), quem); return;
    case 'salvarContas':       gravar_('Contas', validar_('Contas', req.itens), quem); return;
    case 'salvarVeiculos':     gravar_('Veiculos', validar_('Veiculos', req.itens), quem); return;
    case 'excluirVeiculos':    excluirVeiculos_(lista_(req.ids), quem); return;
    case 'salvarRegistros':    gravar_('VeiculosRegistros', validar_('VeiculosRegistros', req.itens), quem); return;
    case 'excluirRegistros':   excluir_('VeiculosRegistros', lista_(req.ids), quem); return;
    case 'salvarRevisoes':     gravar_('VeiculosRevisoes', validar_('VeiculosRevisoes', req.itens), quem); return;
    case 'excluirRevisoes':    excluir_('VeiculosRevisoes', lista_(req.ids), quem); return;
    case 'salvarBancos':       ligarBancos_(existentes_('Bancos', validar_('Bancos', req.itens)), quem); return;
    case 'resolverNovos':      resolverNovos_(existentes_('BancosNovos', validar_('BancosNovos', req.itens)), quem); return;
    case 'importar':           importarExtrato_(req, quem); return;
    case 'salvarRegras':       gravar_('BancosRegras', validar_('BancosRegras', req.itens), quem); return;
    case 'excluirRegras':      excluir_('BancosRegras', lista_(req.ids), quem); return;
    case 'salvarAjustes':      salvarAjustes_(req.itens, quem); return;
    case 'salvarCategoria':    salvarCategoria_(validar_('Categorias', [req.item])[0], req.antes, quem); return;
    case 'adicionarCategoria': salvarCategoria_(validar_('Categorias', [req.item])[0], null, quem); return;
    case 'removerCategoria':   removerCategoria_(String(req.nome || ''), String(req.tipo || ''), quem); return;
    case 'salvarCategorias':   validar_('Categorias', req.itens).forEach(function (c) { salvarCategoria_(c, null, quem); }); return;
    case 'registrarAparelho':  return registrarAparelho_(req, quem);
    case 'convidar':           return convidar_(quem);
    case 'removerAparelho':    removerAparelho_(String(req.id || ''), quem); return;
    case 'desativarCodigo':    desativarCodigo_(quem); return;
    default: throw new Error('Ação desconhecida: ' + acao);
  }
}

// enxuto = sem os campos vazios (o app novo pede assim; a resposta fica bem menor)
function dados_(quem, enxuto) {
  var p = props_(), corte = diaMenos_(hoje_(), 45);
  var lista = function (nome) {
    return aba_(nome).linhas.map(function (r) {
      if (!enxuto) return r.o;
      var o = {};
      Object.keys(r.o).forEach(function (c) { if (r.o[c] !== '') o[c] = r.o[c]; });
      return o;
    });
  };
  var ajustes = {};
  lista('Ajustes').forEach(function (a) { ajustes[a.chave] = a.valor; });
  return {
    contas: lista('Contas'), categorias: lista('Categorias'), lancamentos: lista('Lancamentos'),
    veiculos: lista('Veiculos'), registros: lista('VeiculosRegistros'), revisoes: lista('VeiculosRevisoes'),
    bancos: lista('Bancos'), regras: lista('BancosRegras'),
    novos: lista('BancosNovos').filter(function (n) { return n.situacao === 'novo' || String(n.data) >= corte; }),
    ajustes: ajustes,
    aparelho: { id: quem.id, nome: quem.nome },
    aparelhos: aparelhos_().map(function (a) { return { id: a.id, nome: a.nome, criado: a.criado, uso: p['USO_' + a.id] || a.criado }; }),
    codigo_antigo: !!p.TOKEN,
    automacao: {
      ligada: p.AUTOMACAO === 'sim', backup: p.ULTIMO_BACKUP || '', rotina: p.ULTIMA_ROTINA || '', erro: p.ERRO_ROTINA || '',
      bancos: lerJson_('PLUGGY_ACESSOS', []).map(function (a) { return { nome: a.nome, vence: a.vence, contas: a.itens.length }; }),
      recusados: +(p.RECUSADOS || 0)
    },
    busca: RESULTADO_, planilha: SpreadsheetApp.getActive().getUrl(), api: API, atualizado: new Date().toISOString()
  };
}

// Veículo com histórico não some: só dá para arquivar. Excluir serve para cadastro feito por engano.
function excluirVeiculos_(ids, quem) {
  ids.forEach(function (id) {
    var usa = function (r) { return String(r.o.veiculo) === String(id); };
    if (aba_('VeiculosRegistros').linhas.some(usa) || aba_('Lancamentos').linhas.some(usa)) throw new Error('Este veículo tem histórico. Arquive em vez de excluir.');
    excluir_('VeiculosRevisoes', aba_('VeiculosRevisoes').linhas.filter(usa).map(function (r) { return r.o.id; }), quem);
  });
  excluir_('Veiculos', ids, quem);
}

// Uma conta do app recebe de uma conexão só; ligar outra desfaz a anterior (serve para conexão refeita no Meu Pluggy).
function ligarBancos_(itens, quem) {
  itens.forEach(function (it) {
    var b = aba_('Bancos').pos[it.id].o;
    if (it.conta !== undefined && it.conta !== b.conta) { // o que ainda não foi lançado volta na conta certa
      var t = aba_('BancosNovos');
      gravarAba_(t);
      apagarLinhas_(t, t.linhas.filter(function (r) { return r.o.origem === it.id && r.o.situacao !== 'lancado'; }));
    }
    if (!it.conta) return;
    if (!it.desde && !b.desde) it.desde = hoje_();
    aba_('Bancos').linhas.forEach(function (r) { if (r.o.conta === it.conta && r.o.id !== it.id) gravar_('Bancos', [{ id: r.o.id, conta: '', modo: '' }], quem); });
  });
  gravar_('Bancos', itens, quem);
}

// Se o lançamento não chegou a ser gravado, o item continua na lista para conferir (não pode sumir).
function resolverNovos_(itens, quem) {
  var L = aba_('Lancamentos').pos;
  itens.forEach(function (it) { if (it.situacao === 'lancado' && !L[it.lancamento]) throw new Error('O lançamento não foi gravado: confira de novo o item do banco'); });
  gravar_('BancosNovos', itens, quem, true);
}

/* ==================================================================== acesso */

function hash_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8));
}
function chaveNova_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
// Propriedades do Script: lidas de uma vez por execução.
var PROPS_ = null;
function props_() { return PROPS_ || (PROPS_ = PropertiesService.getScriptProperties().getProperties()); }
function guardar_(k, v) { PropertiesService.getScriptProperties().setProperty(k, String(v)); if (PROPS_) PROPS_[k] = String(v); }
function apagar_(k) { PropertiesService.getScriptProperties().deleteProperty(k); if (PROPS_) delete PROPS_[k]; }
function lerJson_(chave, padrao) { try { return JSON.parse(props_()[chave]) || padrao; } catch (e) { return padrao; } }
function guardarJson_(chave, v) { guardar_(chave, JSON.stringify(v)); }
function aparelhos_() { return lerJson_('APARELHOS', []); }

// Cada aparelho tem a própria chave (só o resumo dela fica guardado). O código antigo, compartilhado,
// continua valendo até ser desativado no app.
function autorizar_(token) {
  token = String(token || '');
  var h = hash_(token);
  var a = aparelhos_().filter(function (x) { return x.hash === h; })[0];
  if (a) {
    var uso = props_()['USO_' + a.id] || '';
    if (uso.slice(0, 13) !== agora_().slice(0, 13)) guardar_('USO_' + a.id, agora_()); // no máximo uma gravação por hora
    return { id: a.id, nome: a.nome };
  }
  var antigo = props_().TOKEN;
  if (antigo && token && hash_(antigo) === h) return { id: '', nome: 'Código compartilhado' };
  recusar_();
  throw new Error('nao_autorizado');
}
function recusar_() {
  guardar_('RECUSADOS', +(props_().RECUSADOS || 0) + 1);
  Utilities.sleep(800); // tentar adivinhar fica inviável
}

function novoAparelho_(nome) {
  var lista = aparelhos_(), token = chaveNova_();
  if (lista.length >= 20) throw new Error('Aparelhos demais: remova algum antes');
  var a = { id: 'a' + chaveNova_().slice(0, 10), nome: limparNome_(nome), hash: hash_(token), criado: new Date().toISOString() };
  lista.push(a);
  guardarJson_('APARELHOS', lista);
  return { token: token, id: a.id, nome: a.nome };
}
function limparNome_(s) { return String(s || '').replace(/[<>\r\n\t]/g, ' ').trim().slice(0, 40) || 'Aparelho'; }

function registrarAparelho_(req, quem) {
  if (quem.id) { // já tem chave própria: só troca o nome
    var lista = aparelhos_();
    lista.forEach(function (a) { if (a.id === quem.id) a.nome = limparNome_(req.nome); });
    guardarJson_('APARELHOS', lista);
    return { token: '', id: quem.id, nome: limparNome_(req.nome) };
  }
  var novo = novoAparelho_(req.nome);
  historico_(novo.nome, 'conectou', 'Aparelhos', novo.id, '', '');
  return novo;
}

// Convite de uso único, válido por 30 minutos, para conectar outro celular ou computador.
function convidar_(quem) {
  var agora = Date.now(), chave = chaveNova_();
  var lista = lerJson_('CONVITES', []).filter(function (c) { return c.ate > agora; }).slice(-4);
  lista.push({ hash: hash_(chave), ate: agora + 30 * 60000 });
  guardarJson_('CONVITES', lista);
  historico_(quem.nome, 'convidou', 'Aparelhos', '', '', '');
  return { convite: chave, minutos: 30 };
}
function entrar_(req) {
  var agora = Date.now(), h = hash_(String(req.convite || '')), lista = lerJson_('CONVITES', []);
  var achou = lista.filter(function (c) { return c.hash === h && c.ate > agora; })[0];
  if (!achou) { recusar_(); throw new Error('Convite inválido ou vencido. Gere outro no aparelho que já está conectado.'); }
  guardarJson_('CONVITES', lista.filter(function (c) { return c !== achou && c.ate > agora; }));
  var novo = novoAparelho_(req.nome);
  historico_(novo.nome, 'conectou', 'Aparelhos', novo.id, '', '');
  return novo;
}
function removerAparelho_(id, quem) {
  var lista = aparelhos_(), a = lista.filter(function (x) { return x.id === id; })[0];
  if (!a) return;
  guardarJson_('APARELHOS', lista.filter(function (x) { return x.id !== id; }));
  apagar_('USO_' + id);
  historico_(quem.nome, 'removeu', 'Aparelhos', id, a.nome, '');
}
function desativarCodigo_(quem) {
  if (!quem.id) throw new Error('Este aparelho ainda usa o código antigo. Reabra o app e tente de novo.');
  apagar_('TOKEN');
  historico_(quem.nome, 'desativou', 'Aparelhos', '', 'código compartilhado', '');
}

// Se o endereço sair terminando em /dev, cole aqui o endereço do App da Web
// (Implantar › Gerenciar implantações › URL terminando em /exec) e rode de novo.
var URL_DO_APP = '';

function codigoDoApp() { Logger.log('Código do app (copie tudo):\n\n' + codigoDoApp_()); }
function mostrarCodigo() { avisar_('Código do app (copie tudo e cole no app)', codigoDoApp_()); }
function codigoDoApp_() {
  var url = URL_DO_APP || ScriptApp.getService().getUrl();
  if (!url) throw new Error('Implante primeiro: Implantar › Nova implantação › App da Web.');
  if (!/\/exec$/.test(url)) throw new Error('O endereço precisa terminar em /exec. Copie a URL em Implantar › Gerenciar implantações, cole em URL_DO_APP (logo acima desta função) e rode de novo.');
  if (!props_().TOKEN) guardar_('TOKEN', chaveNova_());
  return Utilities.base64EncodeWebSafe(JSON.stringify({ u: url, t: props_().TOKEN }));
}

// Celular perdido e sem outro aparelho por perto: desconecta todos e gera um código novo.
function trocarToken() {
  aparelhos_().forEach(function (a) { apagar_('USO_' + a.id); });
  ['APARELHOS', 'CONVITES'].forEach(apagar_);
  guardar_('TOKEN', chaveNova_());
  avisar_('Todos os aparelhos foram desconectados', 'Conecte de novo com o código novo (menu Finanças › Mostrar código).');
}

/* ================================================================= validação */

function lista_(v) {
  if (!Array.isArray(v)) throw new Error('Pedido inválido');
  if (v.length > MAX_ITENS) throw new Error('Itens demais de uma vez (máximo ' + MAX_ITENS + ')');
  return v;
}

function dataValida_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m || +m[1] < 1990 || +m[1] > 2100) return false;
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function conferir_(campo, regra, v) {
  if (v !== null && typeof v === 'object') throw new Error('Valor inválido em ' + campo);
  if (v === null) v = '';
  if (Array.isArray(regra)) {
    if (regra.indexOf(String(v)) < 0) throw new Error((campo === 'tipo' ? 'Tipo inválido: ' : 'Valor inválido em ' + campo + ': ') + v);
    return String(v);
  }
  var obrigatorio = regra.slice(-1) === '!', tipo = obrigatorio ? regra.slice(0, -1) : regra;
  if (typeof v === 'string' && v.length > MAX_TEXTO) throw new Error('Texto longo demais em ' + campo);
  if (String(v).trim() === '') { if (obrigatorio) throw new Error('Falta preencher: ' + campo); return ''; }
  switch (tipo) {
    case 'txt': return String(v);
    case 'id': if (!/^[\w-]{1,40}$/.test(String(v))) throw new Error('Id inválido'); return String(v);
    case 'cor': if (!/^#[0-9a-fA-F]{6}$/.test(String(v))) throw new Error('Cor inválida'); return String(v);
    case 'data': if (!dataValida_(String(v))) throw new Error('Data inválida: ' + v); return String(v);
    case 'mes': if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v))) throw new Error('Fatura inválida: ' + v); return String(v);
    case 'conta': if (!aba_('Contas').pos[String(v)]) throw new Error('Conta não encontrada: ' + v); return String(v);
    case 'veiculo': if (!aba_('Veiculos').pos[String(v)]) throw new Error('Veículo não encontrado: ' + v); return String(v);
    case 'num': case 'int': case 'dia':
      var n = Number(v);
      if (!isFinite(n) || Math.abs(n) > 1e9) throw new Error('Número inválido em ' + campo);
      if (tipo === 'dia' && (n < 1 || n > 31)) throw new Error('Dia inválido em ' + campo);
      return tipo === 'num' ? n : Math.round(n);
  }
  throw new Error('Regra desconhecida: ' + tipo);
}

// Só passam colunas conhecidas, no formato certo. Campo que não veio no pedido fica como está na planilha.
function validar_(nome, itens) {
  var esquema = ESQUEMA[nome];
  return lista_(itens).map(function (it) {
    if (!it || typeof it !== 'object' || Array.isArray(it)) throw new Error('Item inválido');
    var o = {};
    Object.keys(esquema).forEach(function (c) { if (it[c] !== undefined) o[c] = conferir_(c, esquema[c], it[c]); });
    if (esquema.id && !o.id) throw new Error('Id inválido');
    return o;
  });
}
function existentes_(nome, itens) {
  var t = aba_(nome);
  return itens.filter(function (it) { return t.pos[it.id]; });
}

// Texto começando com = + - @ seria lido pelo Sheets como fórmula: o apóstrofo força texto puro.
function seguro_(v) { return (typeof v === 'string' && /^[=+\-@]/.test(v) && isNaN(Number(v))) ? "'" + v : v; }

/* ==================================================================== tabelas */

// Cada aba é lida uma vez só por execução. As mudanças são feitas na memória e gravadas todas juntas no
// fim (descarregar_): se algo der errado no meio do pedido, a planilha não fica pela metade.
var MEMORIA_ = {};

function aba_(nome) {
  if (MEMORIA_[nome]) return MEMORIA_[nome];
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(nome);
  var t = { nome: nome, sh: sh, cab: ABAS[nome].slice(), linhas: [], pos: {}, chave: CHAVE[nome] || 'id', mudou: [], novas: [] };
  if (sh && sh.getLastRow() > 0) {
    var vals = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), fuso = ss.getSpreadsheetTimeZone();
    t.cab = vals[0].map(String);
    // Anotação ou fórmula que alguém pôs à direita da tabela não é do app: não é lida nem regravada.
    t.cab = t.cab.slice(0, 1 + Math.max.apply(null, ABAS[nome].map(function (c) { return t.cab.lastIndexOf(c); })));
    for (var i = 1; i < vals.length; i++) {
      if (vals[i].slice(0, t.cab.length).join('') === '') continue;
      var o = {};
      t.cab.forEach(function (c, j) {
        if (!c) return;
        var v = vals[i][j];
        if (v instanceof Date) v = Utilities.formatDate(v, fuso, c === 'fatura' ? 'yyyy-MM' : 'yyyy-MM-dd');
        else if (typeof v === 'string' && /^'[=+\-@]/.test(v)) v = v.slice(1);
        if (DATAS.indexOf(c) >= 0) v = dataEscrita_(v);
        o[c] = v;
      });
      t.linhas.push({ n: i + 1, o: o });
    }
  }
  indexar_(t);
  return MEMORIA_[nome] = t;
}
// Data digitada à mão na planilha (25/12/2026) vira a do app (2026-12-25).
function dataEscrita_(v) {
  var m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(String(v)), d = m && m[3] + '-' + dd_(m[2]) + '-' + dd_(m[1]);
  return d && dataValida_(d) ? d : v;
}
// Linha digitada à mão não tem id: ganha um, para dar para editar no app.
function completarIds_() {
  ['Lancamentos', 'VeiculosRegistros', 'VeiculosRevisoes'].forEach(function (nome) {
    var t = aba_(nome);
    if (t.cab.indexOf('id') < 0) return;
    t.linhas.forEach(function (r) { if (vazio_(r.o.id)) { r.o.id = idNovo_('m'); t.pos[r.o.id] = r; mudou_(t, r); } });
  });
}
function indexar_(t) { t.pos = {}; t.linhas.forEach(function (r) { var k = r.o[t.chave]; if (k !== undefined && k !== '') t.pos[String(k)] = r; }); }
function agora_() { return new Date().toISOString(); }
function vazio_(v) { return v === undefined || v === null || v === ''; }
function igual_(a, b) { return (vazio_(a) && vazio_(b)) || String(a) === String(b); }

// Cria ou altera. Na alteração, só os campos enviados mudam: assim um aparelho com dados antigos
// não desfaz o que o outro acabou de editar.
function gravar_(nome, itens, quem, semHistorico) {
  if (!itens.length) return;
  var t = completa_(nome), agora = agora_(), esquema = ESQUEMA[nome] || {}, tem = {};
  t.cab.forEach(function (c) { if (c) tem[c] = 1; });
  itens.forEach(function (it) { // item novo precisa dos campos obrigatórios (conferido antes de mexer em qualquer coisa)
    if (!t.pos[String(it[t.chave])]) Object.keys(esquema).forEach(function (c) {
      if ((typeof esquema[c] === 'string' ? esquema[c].slice(-1) === '!' : c === 'tipo' && esquema[c].indexOf('') < 0) && vazio_(it[c]))
        throw new Error(nome === 'Lancamentos' ? 'Este lançamento foi excluído em outro aparelho' : 'Falta preencher: ' + c);
    });
  });
  itens.forEach(function (it) {
    var r = t.pos[String(it[t.chave])];
    if (r) {
      var antes = {}, depois = {}, n = 0;
      Object.keys(it).forEach(function (c) {
        if (c === t.chave || c === 'criado_em' || !tem[c] || igual_(r.o[c], it[c])) return;
        antes[c] = r.o[c]; depois[c] = it[c]; r.o[c] = it[c]; n++;
      });
      if (!n) return;
      if (tem.atualizado_em) r.o.atualizado_em = agora;
      mudou_(t, r);
      if (!semHistorico) historico_(quem.nome, 'alterou', nome, it[t.chave], antes, depois);
    } else {
      var o = {};
      t.cab.forEach(function (c) { if (c) o[c] = it[c] === undefined ? '' : it[c]; });
      if (tem.criado_em && !o.criado_em) o.criado_em = agora;
      if (tem.atualizado_em) o.atualizado_em = agora;
      if (tem.autor) o.autor = quem.nome;
      nova_(t, o);
      if (!semHistorico) historico_(quem.nome, 'criou', nome, o[t.chave], '', resumo_(o));
    }
  });
}

function mudou_(t, r) { if (r.n && t.mudou.indexOf(r) < 0) t.mudou.push(r); }
function nova_(t, o) { var r = { n: 0, o: o }; t.linhas.push(r); if (!vazio_(o[t.chave])) t.pos[String(o[t.chave])] = r; t.novas.push(r); return r; }

// Planilha ainda sem as colunas novas (preparar() não rodou): cria antes de gravar, para nada se perder.
function completa_(nome) {
  var t = aba_(nome);
  if (t.sh && ABAS[nome].every(function (c) { return t.cab.indexOf(c) >= 0; })) return t;
  garantirAba_(SpreadsheetApp.getActive(), nome);
  delete MEMORIA_[nome];
  return aba_(nome);
}

// Grava de uma vez tudo que mudou na memória.
function descarregar_() { Object.keys(MEMORIA_).forEach(function (nome) { gravarAba_(MEMORIA_[nome]); }); }

function gravarAba_(t) {
  var rs = t.mudou.sort(function (a, b) { return a.n - b.n; }), novas = t.novas;
  t.mudou = []; t.novas = [];
  for (var i = 0; i < rs.length;) { // linhas vizinhas vão numa gravação só
    var j = i;
    while (j + 1 < rs.length && rs[j + 1].n === rs[j].n + 1) j++;
    preencher_(t, rs[i].n, rs.slice(i, j + 1));
    i = j + 1;
  }
  if (!novas.length) return;
  if (!t.sh) { garantirAba_(SpreadsheetApp.getActive(), t.nome); t.sh = SpreadsheetApp.getActive().getSheetByName(t.nome); }
  var ini = t.sh.getLastRow() + 1;
  caber_(t.sh, ini + novas.length - 1);
  novas.forEach(function (r, k) { r.n = ini + k; });
  preencher_(t, ini, novas);
}
// O formato vai junto (texto ou número): sem isso o Sheets transformaria "3/10" em data.
function preencher_(t, linha, rs) {
  var formatos = t.cab.map(function (c) { return NUMERICAS.indexOf(c) < 0 ? '@' : 'General'; });
  var faixa = t.sh.getRange(linha, 1, rs.length, t.cab.length);
  faixa.setNumberFormats(rs.map(function () { return formatos; }));
  faixa.setValues(rs.map(function (r) { return t.cab.map(function (c) { return c && !vazio_(r.o[c]) ? seguro_(r.o[c]) : ''; }); }));
}
// A planilha nasce com 1.000 linhas: aumenta quando acabar.
function caber_(sh, linhas) { var falta = linhas - sh.getMaxRows(); if (falta > 0) sh.insertRowsAfter(sh.getMaxRows(), falta + 200); }

// Lançamento excluído vai para a aba "Lixeira"; nas outras abas o conteúdo fica no Histórico.
function excluir_(nome, ids, quem) {
  var t = aba_(nome), rs = [];
  ids.forEach(function (i) { var r = t.pos[String(i)]; if (r && rs.indexOf(r) < 0) rs.push(r); });
  if (!rs.length) return;
  gravarAba_(t); // o que estava pendente vai antes, porque os números das linhas vão mudar
  if (nome === 'Lancamentos') paraLixeira_(rs);
  rs.forEach(function (r) { historico_(quem.nome, 'excluiu', nome, r.o[t.chave], resumo_(r.o), ''); });
  SpreadsheetApp.flush(); // só apaga depois que a cópia foi gravada
  apagarLinhas_(t, rs);
}

function apagarLinhas_(t, rs) {
  if (!rs.length) return;
  rs.sort(function (a, b) { return b.n - a.n; });
  for (var i = 0; i < rs.length;) {
    var j = i;
    while (j + 1 < rs.length && rs[j + 1].n === rs[j].n - 1) j++;
    t.sh.deleteRows(rs[j].n, j - i + 1);
    i = j + 1;
  }
  var fora = rs.map(function (r) { return r.n; });
  t.linhas = t.linhas.filter(function (r) { return rs.indexOf(r) < 0; });
  t.linhas.forEach(function (r) { r.n -= fora.filter(function (n) { return n < r.n; }).length; });
  indexar_(t);
}

function paraLixeira_(rs) {
  var ss = SpreadsheetApp.getActive(), lx = ss.getSheetByName('Lixeira');
  if (!lx) lx = ss.insertSheet('Lixeira');
  if (!lx.getLastRow()) {
    var cab0 = ['excluido_em'].concat(ABAS.Lancamentos);
    if (lx.getMaxColumns() < cab0.length) lx.insertColumnsAfter(lx.getMaxColumns(), cab0.length - lx.getMaxColumns());
    lx.getRange(1, 1, 1, cab0.length).setValues([cab0]).setFontWeight('bold').setBackground('#EEF1F5');
    lx.setFrozenRows(1);
  }
  var cab = lx.getRange(1, 1, 1, lx.getLastColumn()).getValues()[0].map(String), agora = agora_();
  var ini = lx.getLastRow() + 1;
  caber_(lx, ini + rs.length - 1);
  var faixa = lx.getRange(ini, 1, rs.length, cab.length);
  faixa.setNumberFormat('@');
  faixa.setValues(rs.map(function (r) { return cab.map(function (c) { return c === 'excluido_em' ? agora : vazio_(r.o[c]) ? '' : seguro_(r.o[c]); }); }));
}

/* ----------------------------------------------------- categorias e ajustes */

function salvarCategoria_(it, antes, quem) {
  var t = completa_('Categorias');
  var acha = function (nome, tipo) { return t.linhas.filter(function (r) { return String(r.o.nome) === String(nome) && r.o.tipo === tipo; })[0]; };
  var r = acha(antes && antes.nome ? antes.nome : it.nome, it.tipo), mudouNome = antes && antes.nome && antes.nome !== it.nome;
  if (mudouNome && acha(it.nome, it.tipo)) throw new Error('Já existe uma categoria com esse nome');
  if (!r) {
    var o = {}; t.cab.forEach(function (c) { if (c) o[c] = it[c] === undefined ? '' : it[c]; });
    nova_(t, o);
    historico_(quem.nome, 'criou', 'Categorias', it.nome, '', resumo_(o));
    return;
  }
  var velho = resumo_(r.o);
  Object.keys(it).forEach(function (c) { if (t.cab.indexOf(c) >= 0) r.o[c] = it[c]; });
  mudou_(t, r);
  historico_(quem.nome, 'alterou', 'Categorias', it.nome, velho, resumo_(r.o));
  if (!mudouNome) return;
  // o nome novo vale também para o que já foi lançado
  var entrada = it.tipo === 'entrada';
  var troca = function (nomeAba, serve) {
    var tt = aba_(nomeAba);
    tt.linhas.forEach(function (x) { if (x.o.categoria === antes.nome && serve(x.o)) { x.o.categoria = it.nome; mudou_(tt, x); } });
  };
  troca('Lancamentos', function (l) { return (l.tipo === 'entrada' || l.tipo === 'plano') === entrada; });
  troca('BancosNovos', function (l) { return (l.tipo === 'entrada') === entrada; });
  troca('BancosRegras', function (l) { return (l.sentido === 'entrada') === entrada; });
}

function removerCategoria_(nome, tipo, quem) {
  var t = aba_('Categorias'), r = t.linhas.filter(function (x) { return String(x.o.nome) === nome && x.o.tipo === tipo; })[0];
  if (!r) return;
  historico_(quem.nome, 'excluiu', 'Categorias', nome, resumo_(r.o), '');
  gravarAba_(t);
  apagarLinhas_(t, [r]);
}

function salvarAjustes_(itens, quem) {
  if (!itens || typeof itens !== 'object') throw new Error('Pedido inválido');
  var linhas = Object.keys(itens).map(function (k) {
    if (AJUSTES_PERMITIDOS.indexOf(k) < 0) throw new Error('Ajuste desconhecido: ' + k);
    var v = conferir_(k, 'txt', itens[k]);
    if (k === 'lembrete_email' && v && !/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+(,\s*[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+){0,2}$/.test(v)) throw new Error('E-mail inválido');
    return { chave: k, valor: v };
  });
  gravar_('Ajustes', linhas, quem);
}

/* ------------------------------------------------- histórico de alterações */

var DIARIO_ = [];
function resumo_(o) {
  var r = {};
  Object.keys(o).forEach(function (c) { if (!vazio_(o[c]) && c !== 'atualizado_em' && c !== 'criado_em') r[c] = o[c]; });
  return r;
}
function historico_(quem, acao, aba, id, antes, depois) {
  var txt = function (v) { return (v && typeof v === 'object' ? JSON.stringify(v) : String(v || '')).slice(0, 3000); };
  DIARIO_.push([agora_(), quem, acao, aba, String(id || ''), txt(antes), txt(depois)]);
}
function gravarHistorico_() {
  if (!DIARIO_.length) return;
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('Historico');
  if (!sh) { garantirAba_(ss, 'Historico'); sh = ss.getSheetByName('Historico'); }
  var linhas = DIARIO_; DIARIO_ = [];
  if (linhas.length > 200) linhas = linhas.slice(0, 200).concat([[agora_(), linhas[0][1], 'mais', '', '', '', (linhas.length - 200) + ' alterações iguais no mesmo pedido']]);
  var ini = sh.getLastRow() + 1;
  caber_(sh, ini + linhas.length - 1);
  var faixa = sh.getRange(ini, 1, linhas.length, linhas[0].length);
  faixa.setNumberFormat('@');
  faixa.setValues(linhas.map(function (l) { return l.map(seguro_); }));
}
function ultimosDoHistorico_(limite) {
  var sh = SpreadsheetApp.getActive().getSheetByName('Historico'), n = Math.min(300, Math.max(1, +limite || 100));
  if (!sh || sh.getLastRow() < 2) return [];
  var ini = Math.max(2, sh.getLastRow() - n + 1);
  return sh.getRange(ini, 1, sh.getLastRow() - ini + 1, 7).getValues().reverse().map(function (r) {
    return { quando: String(r[0]), quem: String(r[1]), acao: String(r[2]), aba: String(r[3]), id: String(r[4]), antes: String(r[5]), depois: String(r[6]) };
  });
}

/* ============================================================ datas e textos */

var FUSO = 'America/Sao_Paulo';
var HOJE_ = '';
function hoje_() { return HOJE_ || (HOJE_ = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd')); }
function dd_(n) { return ('0' + n).slice(-2); }
function arred_(v) { return Math.round((+v || 0) * 100) / 100; }
function numero_(v) {
  if (typeof v === 'number') return v;
  var s = String(v || '').replace(/[R$\s]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  return parseFloat(s) || 0;
}
function somaMeses_(ym, n) {
  var p = ym.split('-').map(Number), t = p[0] * 12 + (p[1] - 1) + n;
  return Math.floor(t / 12) + '-' + dd_(t % 12 + 1);
}
function ultimoDia_(ym) { var p = ym.split('-').map(Number); return new Date(Date.UTC(p[0], p[1], 0)).getUTCDate(); }
function diaMais_(d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
function diaMenos_(d, n) { return diaMais_(d, -n); }
function distancia_(a, b) { return Math.abs(new Date(a + 'T12:00:00Z') - new Date(b + 'T12:00:00Z')) / 86400000; }
function idNovo_(p) { return p + Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function norm_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
var MESES_ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function real_(v) { return 'R$ ' + Math.abs(arred_(v)).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

// Mesma regra do app: em qual fatura (mês de vencimento) cai uma compra feita no dia d.
function faturaDaCompra_(conta, d) {
  var F = +conta.fechamento || 1, V = +conta.vencimento || 1, ym = d.slice(0, 7);
  if (+d.slice(8, 10) > Math.min(F, ultimoDia_(ym))) ym = somaMeses_(ym, 1);
  return V > F ? ym : somaMeses_(ym, 1);
}
function faturasEmAberto_() {
  var f = {};
  aba_('Lancamentos').linhas.forEach(function (r) {
    var l = r.o, c = aba_('Contas').pos[l.conta];
    if (l.tipo === 'despesa' && c && c.o.tipo === 'cartao') {
      var ym = String(l.fatura || '').slice(0, 7) || faturaDaCompra_(c.o, String(l.data)), k = l.conta + '|' + ym;
      f[k] = (f[k] || 0) + numero_(l.valor);
    } else if (l.tipo === 'pagamento' && l.destino && l.fatura) {
      var k2 = l.destino + '|' + String(l.fatura).slice(0, 7);
      f[k2] = (f[k2] || 0) - numero_(l.valor);
    }
  });
  return Object.keys(f).filter(function (k) { return f[k] > 0.009; }).map(function (k) {
    var p = k.split('|'), c = aba_('Contas').pos[p[0]].o;
    return { conta: p[0], nome: c.nome, fatura: p[1], restante: arred_(f[k]), venc: p[1] + '-' + dd_(Math.min(+c.vencimento || 1, ultimoDia_(p[1]))) };
  });
}

/* =========================================================== contas fixas */

// Lançamentos antigos que já eram mensais ("Recorrente mensal" na observação) passam a ter a marca própria.
function marcarRecorrentes_() {
  var t = aba_('Lancamentos');
  if (t.cab.indexOf('repete') < 0) return 0;
  var rs = t.linhas.filter(function (r) { return !r.o.repete && r.o.grupo && /^recorrente mensal/i.test(String(r.o.obs || '')); });
  rs.forEach(function (r) { r.o.repete = 'mensal'; mudou_(t, r); });
  if (rs.length) historico_('Preparação', 'marcou', 'Lancamentos', '', '', rs.length + ' lançamentos como conta fixa mensal');
  return rs.length;
}

// Mantém sempre 12 meses de contas fixas lançados à frente. Se as próximas foram excluídas, a conta
// fixa foi encerrada e não volta.
function renovarRecorrentes_() {
  var t = aba_('Lancamentos'), hoje = hoje_(), limite = somaMeses_(hoje.slice(0, 7), MESES_A_FRENTE), grupos = {}, novos = [];
  t.linhas.forEach(function (r) { if (r.o.repete === 'mensal' && r.o.grupo) (grupos[r.o.grupo] = grupos[r.o.grupo] || []).push(r.o); });
  Object.keys(grupos).forEach(function (g) {
    var ls = grupos[g].sort(function (a, b) { return String(a.data) < String(b.data) ? -1 : 1; }), ult = ls[ls.length - 1];
    if (String(ult.data) <= hoje) return;
    var dias = {}, dia = +ult.data.slice(8, 10), mes = ult.data.slice(0, 7), fat = String(ult.fatura || '').slice(0, 7);
    ls.forEach(function (l) { var d = +String(l.data).slice(8, 10); dias[d] = (dias[d] || 0) + 1; });
    Object.keys(dias).forEach(function (d) { if (dias[d] > dias[dia]) dia = +d; });
    while (mes < limite && novos.length < 400) {
      mes = somaMeses_(mes, 1); fat = fat && somaMeses_(fat, 1);
      novos.push({ id: idNovo_('l'), data: mes + '-' + dd_(Math.min(dia, ultimoDia_(mes))), tipo: ult.tipo, descricao: ult.descricao,
        categoria: ult.categoria, valor: numero_(ult.valor), conta: ult.conta, destino: ult.destino, grupo: g, fatura: fat, origem: ult.origem,
        obs: ult.obs, veiculo: ult.veiculo, repete: 'mensal', situacao: ult.situacao });
    }
  });
  gravar_('Lancamentos', novos, { nome: 'Automático' }, true);
  if (novos.length) historico_('Automático', 'renovou', 'Lancamentos', '', '', novos.length + ' lançamentos de contas fixas');
  return novos.length;
}

/* ============================================================= rotina diária */

function ligarAutomacao_() {
  var nossos = ['rotinaDiaria', 'rotinaTarde', 'backupDiario'];
  ScriptApp.getProjectTriggers().forEach(function (g) { if (nossos.indexOf(g.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(g); });
  ScriptApp.newTrigger('rotinaDiaria').timeBased().everyDays(1).atHour(6).inTimezone(FUSO).create();
  ScriptApp.newTrigger('rotinaTarde').timeBased().everyDays(1).atHour(18).inTimezone(FUSO).create();
  guardar_('AUTOMACAO', 'sim');
}

function rotinaDiaria() {
  var erros = [];
  var passo = function (nome, fn) { try { fn(); } catch (e) { erros.push(nome + ': ' + (e && e.message || e)); } };
  passo('Backup', backupDiario);
  passo('Contas fixas', function () { comTrava_(function () { completarIds_(); renovarRecorrentes_(); limparAntigos_(); }); });
  passo('Bancos', function () { errosDaBusca_(sincronizarBancos_('Automático')); });
  passo('Lembretes', enviarLembretes_);
  guardar_('ULTIMA_ROTINA', agora_());
  guardar_('ERRO_ROTINA', erros.join(' · ').slice(0, 900));
}
function rotinaTarde() {
  try { errosDaBusca_(sincronizarBancos_('Automático')); guardar_('ERRO_ROTINA', ''); }
  catch (e) { guardar_('ERRO_ROTINA', ('Bancos: ' + (e && e.message || e)).slice(0, 900)); }
}
function errosDaBusca_(r) { if (r.erros && r.erros.length) throw new Error(r.erros.join('; ')); }

function limparAntigos_() {
  var corte = diaMenos_(hoje_(), 180), t = aba_('BancosNovos');
  var velhos = t.linhas.filter(function (r) { return r.o.situacao !== 'novo' && String(r.o.data) < corte; });
  if (velhos.length) { gravarAba_(t); apagarLinhas_(t, velhos); }
  var sh = SpreadsheetApp.getActive().getSheetByName('Historico'), sobra = sh ? sh.getLastRow() - 1 - 4000 : 0;
  if (sobra > 0) sh.deleteRows(2, sobra);
}

var PASTA_BACKUP = 'Backups Finanças', DIAS_BACKUP = 30;

function backupDiario() {
  var ss = SpreadsheetApp.getActive(), id = props_().PASTA_BACKUP_ID, pasta = null;
  if (id) { try { pasta = DriveApp.getFolderById(id); if (pasta.isTrashed()) pasta = null; } catch (err) { pasta = null; } }
  if (!pasta) { pasta = DriveApp.createFolder(PASTA_BACKUP); guardar_('PASTA_BACKUP_ID', pasta.getId()); }
  var nome = 'Backup ' + Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd HH:mm') + ' — ' + ss.getName();
  DriveApp.getFileById(ss.getId()).makeCopy(nome, pasta);
  guardar_('ULTIMO_BACKUP', agora_());
  // manda para a lixeira do Drive só as cópias antigas desta pasta
  var limite = Date.now() - DIAS_BACKUP * 86400000, arqs = pasta.getFiles();
  while (arqs.hasNext()) {
    var f = arqs.next();
    if (f.getName().indexOf('Backup ') === 0 && f.getDateCreated().getTime() < limite) f.setTrashed(true);
  }
}
function backupAgora() { backupDiario(); avisar_('Backup feito', 'A cópia está na pasta "' + PASTA_BACKUP + '" do seu Drive.'); }

// Km de hoje: o último informado mais o ritmo dos últimos meses (a mesma conta do app).
function kmHoje_(v, meus) {
  var ks = meus.filter(function (x) { return numero_(x.km) > 0; }), recentes = ks.filter(function (x) { return x.data >= diaMenos_(hoje_(), 200); });
  var maior = ks.reduce(function (m, x) { return !m || numero_(x.km) > numero_(m.km) ? x : m; }, null), km = Math.max(maior ? numero_(maior.km) : 0, numero_(v.km_inicial));
  if (recentes.length < 2) return km;
  var a = recentes[0], b = recentes[recentes.length - 1], dias = distancia_(a.data, b.data), rodou = numero_(b.km) - numero_(a.km);
  return dias >= 14 && rodou > 0 && maior.data < hoje_() ? Math.round(km + rodou / dias * Math.min(90, distancia_(maior.data, hoje_()))) : km;
}
// Itens do plano de revisões que venceram ou estão perto, pelo km ou pelo tempo.
function revisoesPerto_() {
  var hoje = hoje_(), saida = [], regs = aba_('VeiculosRegistros').linhas.map(function (r) { return r.o; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; });
  aba_('VeiculosRevisoes').linhas.forEach(function (r) {
    var p = r.o, v = aba_('Veiculos').pos[p.veiculo], n = norm_(p.nome), cadaKm = numero_(p.cada_km), cadaMeses = numero_(p.cada_meses);
    if (!v || !ativo_(v.o) || !ativo_(p)) return;
    var meus = regs.filter(function (x) { return x.veiculo === p.veiculo; });
    var feito = meus.filter(function (x) { return String(x.servicos || '').split(',').map(norm_).indexOf(n) >= 0 || norm_(x.descricao) === n || (x.tipo === 'oleo' && n === 'oleo do motor'); }).pop() || {};
    var baseKm = Math.max(numero_(p.base_km), numero_(feito.km)), baseData = [String(p.base_data || ''), String(feito.data || '')].sort()[1];
    var falta = cadaKm && baseKm ? baseKm + cadaKm - kmHoje_(v.o, meus) : null, limite = '';
    if (cadaMeses && baseData) { var ym = somaMeses_(baseData.slice(0, 7), cadaMeses); limite = ym + '-' + dd_(Math.min(ultimoDia_(ym), +baseData.slice(8, 10))); }
    var nome = v.o.nome + ': ' + p.nome;
    if (falta !== null && falta <= Math.min(1000, Math.max(150, cadaKm * 0.1))) saida.push(nome + (falta <= 0 ? ', passou ' + Math.round(-falta) + ' km' : ', faltam ' + Math.round(falta) + ' km'));
    else if (limite && limite <= diaMais_(hoje, 20)) saida.push(nome + (limite < hoje ? ', venceu em ' : ', vence em ') + limite.slice(8) + '/' + limite.slice(5, 7));
  });
  return saida;
}

// E-mail da manhã, só quando há algo a pagar ou a conferir. Revisões do veículo vão junto; sozinhas, só às segundas.
// Fica desligado até alguém informar o endereço no app.
function enviarLembretes_() {
  MEMORIA_ = {};
  var aj = aba_('Ajustes').pos, para = aj.lembrete_email ? String(aj.lembrete_email.o.valor || '') : '';
  if (!para) return;
  var hoje = hoje_(), ate = diaMais_(hoje, Math.min(15, Math.max(0, aj.lembrete_dias ? +aj.lembrete_dias.o.valor || 0 : 2)));
  var itens = [];
  aba_('Lancamentos').linhas.forEach(function (r) {
    var l = r.o, c = aba_('Contas').pos[l.conta];
    if (l.tipo !== 'despesa' || !c || c.o.tipo === 'cartao') return;
    if ((l.data >= hoje && l.data <= ate) || (l.situacao === 'pendente' && l.data < hoje)) itens.push({ data: l.data, texto: l.descricao || l.categoria, valor: numero_(l.valor) });
  });
  faturasEmAberto_().forEach(function (f) { if (f.venc <= ate) itens.push({ data: f.venc, texto: 'Fatura ' + f.nome, valor: f.restante }); });
  aba_('VeiculosRegistros').linhas.forEach(function (r) {
    var o = r.o, v = aba_('Veiculos').pos[o.veiculo];
    if (v && o.proxima_data && o.proxima_data >= hoje && o.proxima_data <= ate) itens.push({ data: o.proxima_data, texto: v.o.nome + ': ' + (o.servicos || o.descricao || o.tipo) + ' (revisão prevista)', valor: 0 });
  });
  var novos = aba_('BancosNovos').linhas.filter(function (r) { return r.o.situacao === 'novo'; }).length;
  var revisoes = revisoesPerto_(), segunda = new Date(hoje + 'T12:00:00Z').getUTCDay() === 1;
  if (!itens.length && !novos && !(revisoes.length && segunda)) return;
  itens.sort(function (a, b) { return a.data < b.data ? -1 : 1; });
  var linhas = itens.map(function (i) {
    var quando = i.data < hoje ? 'atrasado desde ' + i.data.slice(8) + '/' + i.data.slice(5, 7) : i.data === hoje ? 'hoje' : i.data.slice(8) + '/' + i.data.slice(5, 7);
    return '• ' + quando + ' — ' + i.texto + (i.valor ? ': ' + real_(i.valor) : '');
  });
  revisoes.forEach(function (t) { linhas.push('• ' + t); });
  if (novos) linhas.push('• ' + novos + ' lançamento(s) dos bancos esperando você conferir no app');
  var total = itens.reduce(function (s, i) { return s + i.valor; }, 0);
  MailApp.sendEmail(para, 'Finanças: ' + (itens.length ? itens.length + ' vencimento(s), ' + real_(total) : novos ? novos + ' lançamento(s) para conferir' : 'revisão de veículo'), linhas.join('\n') + '\n\nVocê muda ou desliga este aviso em Mais › Lembretes, no app.');
}

/* ========================================================== bancos (Pluggy) */

var PLUGGY = 'https://api.pluggy.ai', DIAS_DE_BUSCA = 90;
var ERROS_PLUGGY = {
  CLIENT_SECRET_EXPIRED: 'a chave do Pluggy venceu (vale 180 dias): gere outra em "Acesso via API" e conecte de novo pelo menu da planilha',
  CLIENT_KEYS_UNAUTHORIZED: 'Client ID ou Client Secret errado',
  CLIENT_DISABLED: 'o acesso está desativado no Pluggy',
  CLIENT_IP_NOT_ALLOWED: 'o Pluggy só aceita outros endereços para este acesso (lista de IPs)'
};
var ERROS_ITEM = {
  LOGIN_ERROR: 'A autorização do banco acabou: reconecte no Meu Pluggy',
  OUTDATED: 'O banco não respondeu na última atualização',
  WAITING_USER_INPUT: 'O banco espera uma confirmação sua no Meu Pluggy',
  WAITING_USER_ACTION: 'O banco espera uma confirmação sua no Meu Pluggy'
};
var BANCOS_COMPE = { '260': 'Nubank', '748': 'Sicredi', '323': 'Mercado Pago', '341': 'Itaú', '001': 'Banco do Brasil', '237': 'Bradesco', '104': 'Caixa',
  '033': 'Santander', '077': 'Inter', '336': 'C6', '756': 'Sicoob', '290': 'PagBank', '380': 'PicPay', '212': 'Banco Original', '422': 'Safra' };

function corpo_(r) { try { return JSON.parse(r.getContentText()) || {}; } catch (e) { return {}; } }

function chavePluggy_(ac, renovar) {
  var cache = CacheService.getScriptCache(), k = 'pluggy_' + hash_(ac.id).slice(0, 24), v = renovar ? null : cache.get(k);
  if (v) return v;
  var r = UrlFetchApp.fetch(PLUGGY + '/auth', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ clientId: ac.id, clientSecret: ac.secret }) }), j = corpo_(r);
  if (r.getResponseCode() !== 200 || !j.apiKey) throw new Error(ERROS_PLUGGY[j.codeDescription] || 'o Pluggy recusou o acesso (código ' + r.getResponseCode() + ')');
  cache.put(k, j.apiKey, 6000); // vale 2 horas; guardamos 1h40
  return j.apiKey;
}

function pedirPluggy_(chave, caminhos) {
  if (!caminhos.length) return [];
  return UrlFetchApp.fetchAll(caminhos.map(function (c) {
    return { url: PLUGGY + c, headers: { 'X-API-KEY': chave }, muteHttpExceptions: true };
  })).map(function (r) {
    var cod = r.getResponseCode(), j = corpo_(r);
    return cod === 200 ? j : { falhou: cod, erro: ERROS_PLUGGY[j.codeDescription] || (cod === 404 ? 'conexão não encontrada (confira o itemId)' : 'erro ' + cod) };
  });
}

// Busca tudo de um acesso: situação das conexões, saldos e, das contas já ligadas ao app, os lançamentos.
function coletar_(ac, ligadas) {
  var chave = chavePluggy_(ac), n = ac.itens.length;
  var caminhos = ac.itens.map(function (i) { return '/items/' + i; }).concat(ac.itens.map(function (i) { return '/accounts?itemId=' + i; }));
  var resp = pedirPluggy_(chave, caminhos);
  if (resp.some(function (r) { return r.falhou === 401; })) { chave = chavePluggy_(ac, true); resp = pedirPluggy_(chave, caminhos); }
  var saida = { contas: [], erros: [] };
  ac.itens.forEach(function (id, i) {
    var item = resp[i], lista = resp[n + i];
    if (item.falhou || lista.falhou) { saida.erros.push(ac.nome + ': ' + (item.erro || lista.erro)); return; }
    var erro = ERROS_ITEM[item.status] || '', banco = item.connector && item.connector.name || '';
    (lista.results || []).forEach(function (c) {
      var cd = c.creditData || {}, compe = String(c.bankData && c.bankData.transferNumber || '').split('/')[0];
      saida.contas.push({
        id: c.id, acesso: ac.nome, item: id, instituicao: (!banco || /pluggy/i.test(banco)) ? BANCOS_COMPE[compe] || c.name || 'Banco' : banco,
        nome: String(c.marketingName || c.name || '').slice(0, 60), tipo: c.type === 'CREDIT' ? 'cartao' : c.subtype === 'SAVINGS_ACCOUNT' ? 'poupanca' : 'conta',
        final: String(c.number || '').replace(/\D/g, '').slice(-4), saldo: arred_(c.balance), limite: cd.creditLimit || '', disponivel: vazio_(cd.availableCreditLimit) ? '' : cd.availableCreditLimit,
        vencimento: '', situacao: erro ? 'erro' : 'ok', erro: erro, dados_de: item.lastUpdatedAt || item.updatedAt || ''
      });
    });
    if (erro) saida.erros.push((banco || ac.nome) + ': ' + erro);
  });

  var buscar = saida.contas.filter(function (c) { return ligadas[c.id]; });
  var minimo = diaMenos_(hoje_(), DIAS_DE_BUSCA);
  var pend = buscar.map(function (c) {
    c.txs = []; c.completo = true; c.de = ligadas[c.id].desde > minimo ? ligadas[c.id].desde : minimo;
    return { c: c, base: '/v2/transactions', cauda: '?accountId=' + c.id + '&dateFrom=' + c.de };
  });
  for (var volta = 0; pend.length && volta < 20; volta++) {
    var rs = pedirPluggy_(chave, pend.map(function (p) { return p.base + p.cauda; }));
    pend = pend.filter(function (p, i) {
      if (rs[i].falhou) { p.c.completo = false; saida.erros.push(p.c.instituicao + ': ' + rs[i].erro); return false; }
      p.c.txs = p.c.txs.concat(rs[i].results || []);
      p.cauda = rs[i].next || '';
      return !!p.cauda;
    });
  }
  var cartoes = buscar.filter(function (c) { return c.tipo === 'cartao'; });
  pedirPluggy_(chave, cartoes.map(function (c) { return '/bills?accountId=' + c.id; })).forEach(function (r, i) {
    var c = cartoes[i]; c.faturas = {};
    (r.results || []).forEach(function (f) { c.faturas[f.id] = String(f.dueDate || '').slice(0, 7); });
    var ult = (r.results || []).map(function (f) { return String(f.dueDate || '').slice(0, 10); }).sort().pop();
    if (ult) c.vencimento = ult;
  });
  return saida;
}

// A internet é consultada fora da trava (demora); só a gravação segura a planilha.
function sincronizarBancos_(quem) {
  var acessos = lerJson_('PLUGGY_ACESSOS', []);
  if (!acessos.length) return { ligado: false, novos: 0, lancados: 0, erros: [] };
  MEMORIA_ = {};
  var ligadas = {}, coletas = [], erros = [];
  aba_('Bancos').linhas.forEach(function (r) { if (r.o.conta && r.o.modo !== 'ignorar') ligadas[r.o.id] = { desde: String(r.o.desde || hoje_()) }; });
  acessos.forEach(function (ac) {
    try { coletas.push(coletar_(ac, ligadas)); } catch (e) { erros.push(ac.nome + ': ' + (e && e.message || e)); }
  });
  return comTrava_(function () {
    var r = { ligado: true, novos: 0, lancados: 0, ja_estavam: 0, erros: erros }, contas = [];
    coletas.forEach(function (c) { contas = contas.concat(c.contas); r.erros = r.erros.concat(c.erros); });
    atualizarBancos_(contas);
    var por = aba_('Bancos').pos;
    contas.forEach(function (c) {
      var b = por[c.id] && por[c.id].o;
      if (!c.txs || !b || !b.conta || !aba_('Contas').pos[b.conta]) return;
      var x = processar_(b.conta, normalizarTodas_(c, aba_('Contas').pos[b.conta].o, String(b.desde || '')), { origem: c.id, de: c.de, completo: c.completo });
      r.novos += x.novos; r.ja_estavam += x.ja_estavam;
    });
    juntarTransferencias_();
    r.lancados = lancarAutomaticos_();
    if (r.novos || r.lancados) historico_(quem, 'buscou', 'Bancos', '', '', r.novos + ' lançamentos novos, ' + r.lancados + ' lançados sozinhos, ' + r.ja_estavam + ' já estavam no app');
    r.novos = aba_('BancosNovos').linhas.filter(function (x) { return x.o.situacao === 'novo'; }).length;
    return r;
  });
}

function atualizarBancos_(contas) {
  var t = completa_('Bancos'), campos = ['acesso', 'item', 'instituicao', 'nome', 'tipo', 'final', 'saldo', 'limite', 'disponivel', 'vencimento', 'situacao', 'erro', 'dados_de'];
  contas.forEach(function (c) {
    var r = t.pos[c.id] || nova_(t, { id: c.id, conta: '', desde: '', modo: '' });
    campos.forEach(function (k) { if (!(k === 'vencimento' && !c[k])) r.o[k] = c[k]; });
    r.o.atualizado_em = agora_();
    mudou_(t, r);
  });
}

/* ---- do formato do Pluggy para o nosso ---- */

// Data pura vem como meia-noite UTC: converter para Brasília cairia no dia anterior.
function diaLocal_(iso) {
  iso = String(iso || '');
  if (iso.indexOf('T') < 0 || /T00:00:00(\.0+)?Z$/.test(iso)) return iso.slice(0, 10);
  var d = new Date(iso);
  return isNaN(d.getTime()) ? iso.slice(0, 10) : Utilities.formatDate(d, FUSO, 'yyyy-MM-dd');
}

function normalizarTodas_(c, conta, desde) {
  var cartao = conta.tipo === 'cartao', faturas = c.faturas || {}, votos = {};
  // O banco também manda a fatura "prevista" da compra, mas uns usam o mês em que fecha e outros o mês em que
  // vence. As compras de faturas já fechadas mostram qual é o caso deste cartão.
  c.txs.forEach(function (t) {
    var m = t.creditCardMetadata || {}, venc = faturas[m.billId];
    if (venc && /^\d{4}-\d{2}/.test(m.billForecastDate || '')) {
      var a = venc.split('-'), b = m.billForecastDate.split('-'), k = (a[0] - b[0]) * 12 + (a[1] - b[1]);
      votos[k] = (votos[k] || 0) + 1;
    }
  });
  var desvio = Object.keys(votos).sort(function (a, b) { return votos[b] - votos[a]; })[0];
  return c.txs.map(function (t) {
    var m = t.creditCardMetadata || {}, desc = String(t.description || t.descriptionRaw || '').replace(/\s+/g, ' ').trim();
    var valor = t.currencyCode && t.currencyCode !== 'BRL' && t.amountInAccountCurrency ? t.amountInAccountCurrency : t.amount;
    var p = +m.installmentNumber || 0, ps = +m.totalInstallments || 0, x = /\s(\d{1,2})\/(\d{1,2})$/.exec(desc);
    if (cartao && ps < 2 && x && +x[1] >= 1 && +x[1] <= +x[2] && +x[2] > 1) { p = +x[1]; ps = +x[2]; }
    var data = diaLocal_(m.transactionDateTime || t.date), pd = t.paymentData || {}, outro = t.type === 'CREDIT' ? pd.payer : pd.receiver;
    var fat = '';
    if (cartao) fat = faturas[m.billId] || (desvio !== undefined && /^\d{4}-\d{2}/.test(m.billForecastDate || '') ? somaMeses_(m.billForecastDate.slice(0, 7), +desvio) : '') || faturaDaCompra_(conta, data);
    return { id: t.id, provedor_id: String(t.providerId || '').slice(0, 100), data: data, descricao: desc.slice(0, 200), valor: arred_(Math.abs(valor)), sentido: t.type === 'CREDIT' ? 'entrada' : 'saida',
      status: t.status === 'PENDING' ? 'pendente' : 'ok', cat: String(t.category || ''), operacao: String(t.operationType || ''), parcela: ps > 1 ? p || 1 : '', parcelas: ps > 1 ? ps : '', fatura: fat, outro: outro && outro.name || '' };
  }).filter(function (t) {
    if (!dataValida_(t.data) || !(t.valor > 0)) return false;
    if (!cartao && t.status === 'pendente' && t.data > hoje_()) return false;      // pagamento agendado: entra quando acontecer
    if (cartao && t.data > diaMais_(hoje_(), 1) && +t.parcela > 1) return false;   // parcela futura
    return !desde || t.data >= desde;
  });
}

/* ---- reconhecer, sugerir e lançar ---- */

var PEQUENAS_ = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1, em: 1 };
function tituloLimpo_(t) {
  var partes = t.descricao.split('|').map(function (x) { return x.trim(); }).filter(Boolean), base = partes.length > 1 ? partes[partes.length - 1] : t.descricao, meio = partes.length > 1 ? partes[0] : '';
  base = base.replace(/^(passagem )?pedagio\s*-?\s*/i, 'PEDÁGIO ').replace(/^(debito automatico|liquidacao)\s*-\s*/i, '').replace(/\s+-\s+BR$/i, '').replace(/\s\d{1,2}\/\d{1,2}$/, '')
    .replace(/(^|\s)[\d•*.\-\/]{6,}(?=\s|$)/g, ' ').trim() // CPF, CNPJ e números de cartão, inteiros ou mascarados
    .replace(/^(ifd|pag|mp|ec|dl|ebn|pg|htm|asa|asaas|paypal|pagseguro|mercadopago|picpay|sumup|stone|zig|ton|inf|infpay|infinitepay)\s?\*\s?/i, '').replace(/\s+/g, ' ').trim() || t.descricao;
  if (base === base.toUpperCase()) base = base.toLowerCase().split(' ').map(function (p, i) {
    return i && PEQUENAS_[p] ? p : /\d/.test(p) || p.length < 3 ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1); }).join(' ');
  if (/reembolso|estorno/i.test(meio)) base = 'Reembolso ' + base;
  else if (/\bpix\b|transfer/i.test(meio)) base = (t.sentido === 'entrada' ? 'Pix de ' : 'Pix para ') + base;
  return base.slice(0, 80);
}

// Categoria do Pluggy → nomes possíveis no app (vale o primeiro que existir na planilha).
var CATEGORIAS_PLUGGY = [
  [/gas station/i, 'Combustível'], [/toll|parking/i, 'Transporte|Veículo'], [/vehicle maint|vehicle owner|traffic|automotive/i, 'Veículo|Transporte'],
  [/insurance/i, 'Seguros'], [/financing|loan|late payment|interest/i, 'Financiamentos|Tarifas'], [/bank fee|account fee|atm|card fee|tax/i, 'Tarifas'],
  [/grocer/i, 'Mercado'], [/eating|food/i, 'Restaurante'], [/telecom|internet|mobile|houseware|rent|utilit|water|electric|urban land|\bgas\b/i, 'Casa'],
  [/streaming|gaming|digital|\btv\b/i, 'Assinaturas'], [/online shop/i, 'Compras online|Compras'], [/shopping|clothing|electronics|kids|office|bookstore|pet /i, 'Compras'],
  [/health|pharmacy|dentist|optom|hospital/i, 'Saúde'], [/educat|school|university|course|kindergarten/i, 'Educação'], [/gym|sport|wellness/i, 'Esportes'],
  [/travel|airport|accommodation|mileage|bus ticket|leisure|ticket|cinema|theater|museum|stadium/i, 'Viagem e lazer'], [/taxi|public transp|car rental|bicycle|transportation/i, 'Transporte'],
  [/transfer|pix|ted|doc/i, 'Pix enviado']
];
var CATEGORIAS_ENTRADA = [[/salary|retirement|government|^income/i, 'Salário'], [/entrepreneur/i, 'Trabalho'], [/cashback|refund/i, 'Reembolso'],
  [/invest|proceeds|dividend|fixed income|fund/i, 'Rendimentos'], [/transfer|pix|ted|doc/i, 'Pix recebido']];

// Pistas no nome da loja, para quando o banco classifica mal (débito vira "transferência", por exemplo).
var PISTAS_ = [
  [/mercado ?livre|amazon|shopee|aliexpress|magalu|shein/, 'Compras online|Compras'],
  [/\b(auto )?postos?\b|combustive|petrole|petro\b|shell ?box|\bshell\b|ipiranga|abastece/, 'Combustível'],
  [/pedagio|\btaxi\b|\buber\b|\b99 ?(app|pop)/, 'Transporte|Veículo'],
  [/motos?\b|\bmoto|auto ?(pecas|center|eletrica|mecanica)|pneus?\b|oficina|mecanica|borrachari|lava ?(car|jato|rapido)|retifica|funilaria|detran|\bipva\b|despachante|estacionamento|zona azul/, 'Veículo|Transporte'],
  [/farmacia|drogari|\bdroga|clinica|laboratorio|odonto|hospital/, 'Saúde'],
  [/supermercado|mercado\b|mercearia|atacad|hortifruti|acougue|padaria|panificadora/, 'Mercado'],
  [/restaurante|lanch|pizza|sorvet|doces|cafe\b|cafeteria|churrasc|burguer|burger|ifood|espetinho/, 'Restaurante'],
  [/seguro|seguradora/, 'Seguros'], [/\biof\b|anuidade|tarifa/, 'Tarifas'], [/escola|colegio|faculdade|universidade/, 'Educação']
];

function categoriaDoApp_(tabela, texto, tipo) {
  var existe = {};
  aba_('Categorias').linhas.forEach(function (r) { if (r.o.tipo === tipo) existe[norm_(r.o.nome)] = r.o.nome; });
  for (var i = 0; i < tabela.length; i++) if (tabela[i][0].test(texto)) {
    var op = tabela[i][1].split('|');
    for (var j = 0; j < op.length; j++) if (existe[norm_(op[j])]) return existe[norm_(op[j])];
  }
  return '';
}

var COMUNS_ = {};
'pix compra debito credito cartao pagamento transferencia enviada recebida enviado recebido pelo conta para ltda eireli com brasil banco automatico mensal mensalidade parcela boleto fatura loja comercio servicos'
  .split(' ').forEach(function (p) { COMUNS_[p] = 1; });
function palavras_(s) { return norm_(s).split(' ').filter(function (p) { return p.length > 2 && !COMUNS_[p] && !/^\d+$/.test(p); }); }
function parecidos_(a, b) {
  var pa = palavras_(a), pb = palavras_(b);
  return pa.filter(function (p) { return pb.some(function (q) { return p === q || (p.length > 4 && q.length > 4 && (p.indexOf(q) === 0 || q.indexOf(p) === 0)); }); }).length;
}

var FANTASMAS_ = /saldo em atraso|credito de atraso|juros de divida encerrada|encerramento de divida/;

// Confere cada lançamento do banco contra o que já existe no app e decide: já estava, é um previsto,
// dá para sugerir ou é novidade. Aqui nada é lançado; isso fica para lancarAutomaticos_ ou para você, no app.
function processar_(contaId, txs, op) {
  var conta = aba_('Contas').pos[contaId].o, cartao = conta.tipo === 'cartao', N = completa_('BancosNovos'), L = completa_('Lancamentos');
  var saida = { novos: 0, ja_estavam: 0, repetidos: 0 }, quem = { nome: op.quem || 'Banco' }, veio = {}, faltam = [], porProvedor = {}, usados = {}, patches = [];
  var minhas = N.linhas.filter(function (r) { return r.o.conta === contaId; });
  var igual = function (r, t) { return Math.abs(numero_(r.o.valor) - t.valor) < 0.005; };
  txs.forEach(function (t) { veio[t.id] = 1; });
  minhas.forEach(function (r) { if (r.o.provedor_id && r.o.origem === op.origem) porProvedor[r.o.provedor_id] = r; });

  // já conhecido: só acompanha o que mudou no banco (número, valor, pendente → confirmado)
  var acompanhar = function (r, t) {
    var l = r.o.situacao === 'lancado' && L.pos[r.o.lancamento], v0 = numero_(r.o.valor);
    if (r.o.id !== t.id) {
      if (l && l.o.banco_id === r.o.id) patches.push({ id: l.o.id, banco_id: t.id });
      delete N.pos[r.o.id]; r.o.id = t.id; N.pos[t.id] = r; mudou_(N, r);
    }
    if (!igual(r, t)) {
      if (l && Math.abs(Math.abs(numero_(l.o.valor)) - v0) < 0.005) patches.push({ id: l.o.id, valor: numero_(l.o.valor) < 0 ? -t.valor : t.valor });
      r.o.valor = t.valor; mudou_(N, r);
    }
    if (r.o.status !== t.status) { r.o.status = t.status; mudou_(N, r); }
    if (r.o.motivo === 'sumiu') { r.o.motivo = ''; if (!r.o.lancamento) r.o.situacao = 'novo'; mudou_(N, r); }
  };
  txs.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }).forEach(function (t) {
    var r = N.pos[t.id] || (t.provedor_id && porProvedor[t.provedor_id]);
    if (r) { acompanhar(r, t); saida.repetidos++; } else faltam.push(t);
  });
  var tirar = function (lista, serve) { for (var i = 0; i < lista.length; i++) if (serve(lista[i])) return lista.splice(i, 1)[0]; return null; };

  // o banco às vezes apaga um lançamento e cria outro igual com número novo (comum no fechamento da fatura)
  if (op.completo) {
    var orfas = minhas.filter(function (r) { return r.o.origem === op.origem && !veio[r.o.id] && String(r.o.data) >= op.de; });
    faltam = faltam.filter(function (t) {
      var r = tirar(orfas, function (r) {
        return r.o.sentido === t.sentido && distancia_(String(r.o.data), t.data) <= 4 && String(r.o.parcela || '') === String(t.parcela || '') &&
          (igual(r, t) || (cartao && parecidos_(r.o.descricao, t.descricao) && Math.abs(numero_(r.o.valor) - t.valor) <= t.valor * 0.15)); });
      if (r) acompanhar(r, t);
      return !r;
    });
    orfas.forEach(function (r) { // sumiu mesmo: compra cancelada
      if (r.o.motivo === 'sumiu') return;
      if (r.o.situacao === 'novo') r.o.situacao = 'ignorado';
      r.o.motivo = 'sumiu'; mudou_(N, r);
    });
  }
  // o mesmo lançamento pode já ter vindo por outro caminho (arquivo do banco, conexão antiga)
  var outros = minhas.filter(function (r) { return !veio[r.o.id] && r.o.motivo !== 'sumiu' && (r.o.origem !== op.origem || op.origem === 'arquivo'); });
  faltam = faltam.filter(function (t) {
    var r = tirar(outros, function (r) { return r.o.sentido === t.sentido && igual(r, t) && distancia_(String(r.o.data), t.data) <= (r.o.origem === op.origem ? 0 : cartao ? 4 : 1); });
    if (r) saida.repetidos++;
    return !r;
  });

  minhas.forEach(function (r) { if (r.o.lancamento && r.o.motivo !== 'sumiu' && r.o.situacao !== 'ignorado') usados[r.o.lancamento] = 1; });
  L.linhas.forEach(function (r) { if (r.o.banco_id && veio[r.o.banco_id]) usados[r.o.id] = 1; });
  var casados = casar_(contaId, cartao, faltam, usados), fats = cartao ? [] : faturasEmAberto_(), hoje = hoje_();
  faltam.forEach(function (t) {
    var s = sugerir_(conta, cartao, t, casados[t.id], fats);
    nova_(N, { id: t.id, conta: contaId, data: t.data, descricao: t.descricao, valor: t.valor, sentido: t.sentido, status: t.status, tipo: s.tipo, titulo: s.titulo,
      categoria: s.categoria || '', destino: s.destino || '', parcela: t.parcela, parcelas: t.parcelas, fatura: s.fatura || '', veiculo: s.veiculo || '', confianca: s.confianca, motivo: s.motivo,
      par: '', situacao: s.situacao || 'novo', lancamento: s.lancamento || '', provedor_id: t.provedor_id, origem: op.origem, visto_em: agora_(), atualizado_em: agora_() });
    if (s.situacao === 'lancado') {
      var l = L.pos[s.lancamento].o, p = { id: l.id };
      if (!l.banco_id) p.banco_id = t.id;
      if (String(l.data) > hoje || l.situacao === 'pendente') { p.data = t.data; p.situacao = ''; } // estava só previsto e o banco confirmou
      patches.push(p); saida.ja_estavam++;
    } else if (!s.situacao) saida.novos++;
  });
  if (cartao) saida.novos -= anularEstornos_(contaId) * 2;
  gravar_('Lancamentos', patches, quem, true);
  return saida;
}

// Compra e estorno do mesmo valor, os dois ainda por conferir: um anula o outro, não há nada a lançar.
function anularEstornos_(contaId) {
  var N = aba_('BancosNovos'), livres = N.linhas.filter(function (r) { return r.o.conta === contaId && r.o.situacao === 'novo'; }), n = 0;
  livres.filter(function (r) { return r.o.motivo === 'estorno'; }).forEach(function (e) {
    var c = livres.filter(function (r) { return r.o.sentido === 'saida' && r.o.situacao === 'novo' && r.o.motivo !== 'previsto' && Math.abs(numero_(r.o.valor) - numero_(e.o.valor)) < 0.005 &&
      distancia_(String(r.o.data), String(e.o.data)) <= 45 && parecidos_(r.o.descricao, e.o.descricao); })[0];
    if (!c) return;
    [c, e].forEach(function (r) { r.o.situacao = 'ignorado'; r.o.motivo = 'anulado'; mudou_(N, r); });
    n++;
  });
  return n;
}

// Pares banco × app, do mais certo para o menos certo, sem usar o mesmo lançamento duas vezes.
function casar_(contaId, cartao, txs, usados) {
  var pares = [], fim = {}, hoje = hoje_();
  if (!txs.length) return fim;
  var de = diaMenos_(txs[0].data, 13), ate = diaMais_(txs[txs.length - 1].data, 13);
  var candidatos = aba_('Lancamentos').linhas.map(function (r) { return r.o; }).filter(function (l) {
    return !usados[l.id] && ((l.conta === contaId && l.tipo !== 'plano') || (l.destino === contaId && l.tipo === 'transferencia')) &&
      ((String(l.data) >= de && String(l.data) <= ate) || (cartao && +l.parcelas > 1)); });
  txs.forEach(function (t) {
    var regra = regraPara_(t), texto = t.descricao + ' ' + (regra && regra.titulo || '');
    candidatos.forEach(function (l) {
      var v = numero_(l.valor), saiu = l.conta === contaId && (l.tipo === 'entrada' ? v < 0 : v > 0), dif = Math.abs(Math.abs(v) - t.valor);
      if (saiu !== (t.sentido === 'saida') || dif > Math.max(2, Math.abs(v) * 0.4)) return;
      var dias = distancia_(String(l.data), t.data), parcelada = cartao && +l.parcelas > 1 && !l.repete;
      if (parcelada ? dif > 0.07 : dias > 12 || (cartao && +t.parcelas > 1)) return;
      var sim = parecidos_(l.descricao + ' ' + (l.origem || ''), texto), nota = 20 * sim - dias / 10;
      if (parcelada) {
        var fat = String(l.fatura || '').slice(0, 7), mesma = fat === t.fatura;
        if (+t.parcelas > 1) {
          if (+l.parcela === +t.parcela && +l.parcelas === +t.parcelas && (mesma || fat === somaMeses_(t.fatura, 1) || fat === somaMeses_(t.fatura, -1))) pares.push({ t: t, l: l, nota: 200 + nota + (mesma ? 5 : 0), certo: true });
        } else if (mesma) pares.push({ t: t, l: l, nota: (sim || dias <= 4 ? 170 : 50) + nota, certo: !!sim || dias <= 4 }); // alguns bancos não dizem o número da parcela
        return;
      }
      var exato = dif < 0.005, previsto = l.repete || l.situacao === 'pendente' || String(l.data) > hoje || +l.parcelas > 1;
      var quebrado = [0, 50, 90, 99].indexOf(Math.round(t.valor * 100) % 100) < 0 && t.valor > 20; // 1.818,03 igual não é coincidência; 80,00 pode ser
      if (exato && dias <= 4 && (!previsto || sim || quebrado)) pares.push({ t: t, l: l, nota: 150 + nota - 5 * dias, certo: true });
      else if (previsto && (exato || sim)) pares.push({ t: t, l: l, nota: 60 + nota + (exato ? 15 : 0) - dias, certo: false, sim: sim });
    });
  });
  var tUsado = {}, lUsado = {};
  pares.sort(function (a, b) { return b.nota - a.nota; }).forEach(function (p) {
    if (tUsado[p.t.id] || lUsado[p.l.id]) return;
    tUsado[p.t.id] = lUsado[p.l.id] = 1; fim[p.t.id] = p;
  });
  return fim;
}

function regraPara_(t) {
  var d = norm_(t.descricao), melhor = null;
  aba_('BancosRegras').linhas.forEach(function (r) {
    var c = norm_(r.o.contem);
    if (c && d.indexOf(c) >= 0 && (!r.o.sentido || r.o.sentido === t.sentido) && (!melhor || c.length > norm_(melhor.contem).length)) melhor = r.o;
  });
  return melhor;
}

// O que você já lançou antes com nome parecido ensina a categoria.
var PALAVRAS_ = null;
function categoriaPeloHistorico_(t, tipo) {
  if (!PALAVRAS_) {
    PALAVRAS_ = { despesa: {}, entrada: {} };
    aba_('Lancamentos').linhas.forEach(function (r) {
      var l = r.o, m = PALAVRAS_[l.tipo];
      if (!m || !l.categoria || +l.parcela > 1 || /^ajuste /i.test(l.descricao)) return;
      palavras_(l.descricao).forEach(function (p) { if (p.length > 3) { m[p] = m[p] || {}; m[p][l.categoria] = (m[p][l.categoria] || 0) + 1; } });
    });
  }
  var votos = {}, total = 0;
  palavras_(t.descricao).forEach(function (p) {
    var c = PALAVRAS_[tipo][p], soma = 0;
    if (!c) return;
    Object.keys(c).forEach(function (k) { soma += c[k]; });
    Object.keys(c).forEach(function (k) { var v = c[k] / soma * Math.min(p.length, 8); votos[k] = (votos[k] || 0) + v; total += v; });
  });
  var melhor = Object.keys(votos).sort(function (a, b) { return votos[b] - votos[a]; })[0];
  return melhor && votos[melhor] / total >= 0.6 ? melhor : '';
}

function ativo_(o) { return !/^n/i.test(o.ativo || ''); }
function primeiroNome_(s) { return norm_(s).split(' ')[0]; }

// O outro lado é alguém da casa (titular de alguma conta)? Devolve as contas possíveis; null = não é.
function contasDaCasa_(t, contaId) {
  var quem = primeiroNome_(t.outro || String(t.descricao.split('|')[1] || '').replace(/^[\d.*\-\/\s]+/, ''));
  var contas = aba_('Contas').linhas.map(function (r) { return r.o; }).filter(ativo_);
  if (!/same person/i.test(t.cat) && !(quem && contas.some(function (c) { return primeiroNome_(c.titular) === quem; }))) return null;
  return contas.filter(function (c) { return c.tipo !== 'cartao' && c.id !== contaId && (primeiroNome_(c.titular) === quem || /conjunt|casal|familia/.test(norm_(c.titular))); });
}

function sugerir_(conta, cartao, t, par, fats) {
  var d = norm_(t.descricao), titulo = tituloLimpo_(t), entrada = t.sentido === 'entrada';
  if (par) {
    var l = par.l, s = { tipo: l.tipo, titulo: l.descricao, categoria: l.categoria, destino: l.destino, fatura: l.fatura, veiculo: l.veiculo, lancamento: l.id };
    if (par.certo) { s.confianca = 3; s.motivo = 'ja_lancado'; s.situacao = 'lancado'; }
    else { s.confianca = par.sim ? 2 : 1; s.motivo = 'previsto'; if (cartao) s.fatura = t.fatura; }
    return s;
  }
  if (FANTASMAS_.test(d)) return { tipo: 'despesa', titulo: titulo, confianca: 3, motivo: 'fantasma', situacao: 'ignorado' };
  // no cartão, o pagamento da fatura já é lançado pela conta que pagou
  if (cartao && entrada && (/^PAGAMENTO/.test(t.operacao) || /payment/i.test(t.cat) || /pagamento (recebido|de fatura|da fatura|efetuado)|^pagamento$/.test(d)))
    return { tipo: 'pagamento', titulo: titulo, confianca: 3, motivo: 'pagamento_fatura', situacao: 'ignorado' };

  var veiculos = aba_('Veiculos').linhas.map(function (r) { return r.o; }).filter(ativo_), junto = d.replace(/ /g, '');
  var provaveis = /moto(s|r|p|$|\b)/.test(d.replace(/motorista/, '')) ? veiculos.filter(function (v) { return v.tipo === 'moto'; }) : veiculos;
  var placa = veiculos.filter(function (v) { var p = norm_(v.placa).replace(/ /g, ''); return p.length > 5 && junto.indexOf(p) >= 0; })[0];
  var regra = regraPara_(t);
  if (regra && regra.acao === 'ignorar') return { tipo: entrada ? 'entrada' : 'despesa', titulo: titulo, confianca: 3, motivo: 'regra', situacao: 'ignorado' };
  if (regra) return { tipo: regra.tipo || (entrada && !cartao ? 'entrada' : 'despesa'), titulo: regra.titulo || titulo, categoria: regra.categoria, destino: regra.destino, veiculo: placa ? placa.id : regra.veiculo, fatura: t.fatura, confianca: 3, motivo: 'regra' };

  var doHistorico = categoriaPeloHistorico_(t, entrada && !cartao ? 'entrada' : 'despesa');
  if (cartao && entrada) return { tipo: 'despesa', titulo: /^(estorno|reembolso|devolu)/i.test(titulo) ? titulo : 'Estorno ' + titulo, categoria: doHistorico || categoriaDoApp_(CATEGORIAS_PLUGGY, t.cat, 'despesa') || 'Outros', fatura: t.fatura, confianca: 2, motivo: 'estorno' };
  if (!cartao && !entrada) {
    var igual = fats.filter(function (f) { return Math.abs(f.restante - t.valor) < 0.03 && distancia_(f.venc, t.data) <= 20; });
    if (igual.length === 1 || /credit card payment/i.test(t.cat) || /fatura|cartao de credito/.test(d)) {
      var perto = fats.filter(function (f) { return distancia_(f.venc, t.data) <= 40; }).sort(function (a, b) { return distancia_(a.venc, t.data) - distancia_(b.venc, t.data); });
      var f = igual[0] || perto.filter(function (f) { return parecidos_(aba_('Contas').pos[f.conta].o.banco, t.descricao + ' ' + t.outro); })[0] ||
        perto.filter(function (f) { return aba_('Contas').pos[f.conta].o.conta_pagamento === conta.id; })[0];
      return { tipo: 'pagamento', titulo: 'Pagamento fatura' + (f ? ' ' + f.nome : ''), categoria: 'Pagamento de fatura', destino: f ? f.conta : '', fatura: f ? f.fatura : '', confianca: igual.length === 1 ? 3 : 1, motivo: 'pagamento_fatura' };
    }
  }
  if (!cartao && entrada && (/salario/.test(d) || /PORTABILIDADE_SALARIO|FOLHA_PAGAMENTO/.test(t.operacao) || /^(income|salary)/i.test(t.cat)))
    return { tipo: 'entrada', titulo: /salario/.test(d) ? 'Salário' : titulo, categoria: categoriaDoApp_([[/./, 'Salário']], 'x', 'entrada') || 'Outros', confianca: /salario/.test(d) ? 3 : 2, motivo: 'banco' };
  if (!cartao && /\b(aplic|aplicacao|resgate)\b/.test(d)) { // dinheiro guardado: se houver uma conta de poupança ou investimento no app, é transferência
    var guarda = aba_('Contas').linhas.map(function (r) { return r.o; }).filter(function (c) { return ativo_(c) && c.id !== conta.id && /poupan|invest|reserva|cofr/.test(norm_(c.nome)); })[0];
    return { tipo: guarda ? 'transferencia' : entrada ? 'entrada' : 'despesa', titulo: (entrada ? 'Resgate' : 'Aplicação') + (/poupan/.test(d) ? ' da poupança' : ' de investimento').replace('da', entrada ? 'da' : 'na').replace('de', entrada ? 'de' : 'em'),
      destino: guarda ? guarda.id : '', categoria: guarda ? '' : 'Outros', confianca: guarda ? 3 : 1, motivo: guarda ? 'transferencia' : 'novo' };
  }
  var casa = cartao ? null : contasDaCasa_(t, conta.id);
  if (casa) return { tipo: 'transferencia', titulo: 'Transferência entre contas', destino: casa.length === 1 ? casa[0].id : '', confianca: 1, motivo: 'transferencia' };
  if (entrada) {
    var ce = categoriaDoApp_(CATEGORIAS_ENTRADA, t.cat + ' ' + t.operacao, 'entrada');
    return { tipo: 'entrada', titulo: titulo, categoria: doHistorico || ce || 'Outros', confianca: ce && ce !== 'Pix recebido' || doHistorico ? 2 : 1, motivo: doHistorico ? 'historico' : ce ? 'banco' : 'novo' };
  }
  var pista = categoriaDoApp_(PISTAS_, d, 'despesa'), doBanco = categoriaDoApp_(CATEGORIAS_PLUGGY, t.cat, 'despesa');
  if (doBanco === 'Pix enviado' && /cartao debito|compra no debito/.test(d)) doBanco = ''; // compra no débito nunca é Pix
  var cat = /gas station|toll/i.test(t.cat) && doBanco || doHistorico || pista || doBanco;
  return { tipo: 'despesa', titulo: titulo, categoria: cat || 'Outros', fatura: t.fatura, veiculo: placa ? placa.id : /combust|veiculo/.test(norm_(cat)) && provaveis.length === 1 ? provaveis[0].id : '',
    confianca: placa || (doHistorico && (doHistorico === doBanco || doHistorico === pista)) ? 3 : !cat || cat === 'Pix enviado' ? 1 : 2, motivo: placa ? 'placa' : cat && cat === doHistorico ? 'historico' : cat ? 'banco' : 'novo' };
}

// Saiu de uma conta da casa e entrou em outra, mesmo valor e no máximo um dia de diferença: é transferência, não gasto.
function juntarTransferencias_() {
  var t = aba_('BancosNovos'), livres = t.linhas.filter(function (r) { return r.o.situacao === 'novo' && !r.o.par && r.o.motivo !== 'regra' && r.o.motivo !== 'previsto' && aba_('Contas').pos[r.o.conta] && aba_('Contas').pos[r.o.conta].o.tipo !== 'cartao'; });
  livres.filter(function (r) { return r.o.sentido === 'saida'; }).forEach(function (s) {
    var e = livres.filter(function (r) {
      return r.o.sentido === 'entrada' && !r.o.par && r.o.conta !== s.o.conta && Math.abs(numero_(r.o.valor) - numero_(s.o.valor)) < 0.005 &&
        distancia_(String(r.o.data), String(s.o.data)) <= 1 && (r.o.motivo === 'transferencia' || s.o.motivo === 'transferencia'); })[0];
    if (!e) return;
    [[s, e], [e, s]].forEach(function (x) {
      var o = x[0].o;
      o.par = x[1].o.id; o.destino = x[1].o.conta; o.tipo = 'transferencia'; o.titulo = 'Transferência entre contas'; o.categoria = ''; o.motivo = 'transferencia'; o.confianca = 3; o.lancamento = '';
      mudou_(t, x[0]);
    });
  });
}

// Contas no modo "lançar sozinho" ou "ajuste do mês": lança o que é seguro; o duvidoso espera por você no app.
function lancarAutomaticos_() {
  var N = aba_('BancosNovos'), modos = {}, n = 0, quem = { nome: 'Banco' };
  aba_('Bancos').linhas.forEach(function (r) { if (r.o.conta && /^(automatico|ajuste)$/.test(r.o.modo)) modos[r.o.conta] = r.o.modo; });
  N.linhas.forEach(function (r) {
    var o = r.o, conta = aba_('Contas').pos[o.conta], modo = modos[o.conta], par = o.par && N.pos[o.par];
    if (o.situacao !== 'novo' || !modo || !conta || o.origem === 'arquivo') return;
    if (o.tipo === 'transferencia' && !(par ? par.o.situacao === 'novo' && modos[par.o.conta] : +o.confianca >= 3)) return; // espera o outro lado aparecer ou você confirmar
    if (/^(transferencia|pagamento)$/.test(o.tipo) && !o.destino) return;
    if (+o.parcela > 1 && o.motivo !== 'previsto') return; // parcela de uma compra que não está no app: você decide
    var noAjuste = modo === 'ajuste' && conta.o.tipo !== 'cartao' && o.tipo === 'despesa' && o.motivo !== 'previsto' && !o.veiculo && !/combust|veiculo/.test(norm_(o.categoria));
    if (!noAjuste && +o.confianca < 2) return;
    o.lancamento = noAjuste ? somarNoAjuste_(o, quem) : lancar_(o, conta.o, quem);
    o.situacao = 'lancado'; o.atualizado_em = agora_(); mudou_(N, r); n++;
    if (par) { par.o.lancamento = o.lancamento; par.o.situacao = 'lancado'; par.o.atualizado_em = agora_(); mudou_(N, par); }
  });
  return n;
}

function lancar_(n, conta, quem) {
  var cartao = conta.tipo === 'cartao';
  if (n.motivo === 'previsto' && n.lancamento && aba_('Lancamentos').pos[n.lancamento]) { // o que estava previsto aconteceu
    var p = { id: n.lancamento, valor: numero_(n.valor), data: n.data, situacao: '', banco_id: n.id };
    if (cartao && n.fatura) p.fatura = n.fatura;
    gravar_('Lancamentos', [p], quem);
    return n.lancamento;
  }
  var base = { data: n.data, tipo: n.tipo, descricao: n.titulo, categoria: n.categoria || '', valor: numero_(n.valor), conta: conta.id, veiculo: n.veiculo || '', obs: 'Lançado sozinho pelo banco' };
  if (n.tipo === 'entrada') base.origem = n.titulo;
  if (n.tipo === 'transferencia' && n.sentido === 'entrada') { base.conta = n.destino; base.destino = conta.id; }
  else if (n.tipo === 'transferencia' || n.tipo === 'pagamento') base.destino = n.destino || '';
  if (n.tipo === 'pagamento') base.fatura = n.fatura || '';
  if (n.tipo === 'despesa' && n.sentido === 'entrada') base.valor = -base.valor;
  if (n.tipo === 'despesa' && cartao) base.fatura = n.fatura || faturaDaCompra_(conta, n.data);
  var total = cartao && +n.parcelas > 1 ? +n.parcelas : 1, p0 = total > 1 ? +n.parcela || 1 : 1, itens = [], grupo = total > 1 ? idNovo_('g') : '';
  for (var i = p0; i <= total; i++) {
    var l = { id: idNovo_('l') };
    Object.keys(base).forEach(function (k) { l[k] = base[k]; });
    if (total > 1) { l.parcela = i; l.parcelas = total; l.grupo = grupo; l.fatura = somaMeses_(base.fatura, i - p0); }
    if (i === p0) l.banco_id = n.id;
    itens.push(l);
  }
  gravar_('Lancamentos', itens, quem);
  return itens[0].id;
}

// Modo "Ajuste do mês": as saídas da conta viram um lançamento só por mês, com a lista na observação.
function somarNoAjuste_(n, quem) {
  var ym = String(n.data).slice(0, 7), id = ('aj_' + n.conta).slice(0, 32) + '_' + ym.replace('-', ''), r = aba_('Lancamentos').pos[id];
  var parte = n.titulo + ' ' + arred_(n.valor).toFixed(2).replace('.', ',');
  if (r) gravar_('Lancamentos', [{ id: id, valor: arred_(numero_(r.o.valor) + numero_(n.valor)), data: String(r.o.data) > n.data ? r.o.data : n.data, obs: (r.o.obs + ', ' + parte).slice(0, 490) }], quem);
  else gravar_('Lancamentos', [{ id: id, data: n.data, tipo: 'despesa', descricao: 'Ajuste ' + MESES_[+ym.slice(5) - 1], categoria: 'Outros', valor: numero_(n.valor), conta: n.conta, obs: 'Saídas: ' + parte }], quem);
  return id;
}

// Extrato em arquivo (OFX ou CSV), lido pelo app. Passa pelo mesmo reconhecimento e sempre fica para conferir.
function importarExtrato_(req, quem) {
  var conta = conferir_('conta', 'conta!', req.conta), c = aba_('Contas').pos[conta].o, cartao = c.tipo === 'cartao';
  var txs = lista_(req.itens).map(function (i) {
    var desc = String(conferir_('descricao', 'txt', i.descricao) || 'Sem descrição'), data = conferir_('data', 'data!', i.data), v = conferir_('valor', 'num!', i.valor);
    var x = /\s(?:parcela )?(\d{1,2})\/(\d{1,2})$/i.exec(desc), parc = cartao && x && +x[1] <= +x[2] && +x[2] > 1;
    return { id: conferir_('id', 'id!', i.id), provedor_id: '', data: data, descricao: desc, valor: arred_(Math.abs(v)), sentido: i.sentido === 'entrada' ? 'entrada' : 'saida', status: 'ok', cat: '', operacao: '',
      parcela: parc ? +x[1] : '', parcelas: parc ? +x[2] : '', fatura: cartao ? (i.fatura ? conferir_('fatura', 'mes', i.fatura) : faturaDaCompra_(c, data)) : '', outro: '' };
  }).filter(function (t) { return t.valor > 0; });
  RESULTADO_ = processar_(conta, txs, { origem: 'arquivo', completo: false, quem: quem.nome });
  juntarTransferencias_();
  historico_(quem.nome, 'importou', 'Bancos', conta, '', txs.length + ' linhas: ' + RESULTADO_.novos + ' para conferir, ' + RESULTADO_.ja_estavam + ' já estavam no app');
}
var RESULTADO_ = null; // resumo da última busca ou importação, devolvido ao app

/* ---- conectar o Pluggy (menu da planilha) ---- */

function buscarAgora() {
  var r = sincronizarBancos_('Planilha');
  avisar_('Bancos', !r.ligado ? 'Nenhum acesso ao Pluggy configurado. Use Finanças › Conectar bancos.' :
    r.novos + ' lançamento(s) para conferir no app, ' + r.lancados + ' lançados sozinhos.' + (r.erros.length ? '\n\nAtenção:\n' + r.erros.join('\n') : ''));
}

function conectarBancos() {
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(PAGINA_BANCOS_()).setWidth(480).setHeight(600), 'Conectar bancos (Pluggy)');
}

// Chamadas pela janela "Conectar bancos". As chaves ficam só nas Propriedades do Script.
// getUi() só existe com a planilha aberta: fora dela (endereço público do app) estas funções param aqui.
function acessosDoPluggy() { SpreadsheetApp.getUi(); return lerJson_('PLUGGY_ACESSOS', []).map(function (a) { return { nome: a.nome, contas: a.itens.length, vence: a.vence }; }); }

function salvarAcessoPluggy(d) {
  SpreadsheetApp.getUi();
  var uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  var ac = { nome: limparNome_(d.nome), id: (String(d.id || '').match(uuid) || [''])[0], secret: String(d.secret || '').trim(), itens: [] };
  (String(d.itens || '').match(uuid) || []).forEach(function (i) { i = i.toLowerCase(); if (ac.itens.indexOf(i) < 0) ac.itens.push(i); });
  if (!ac.id) throw new Error('Confira o Client ID: ele tem o formato xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.');
  if (ac.secret.length < 20) throw new Error('Confira o Client Secret.');
  if (!ac.itens.length) throw new Error('Cole pelo menos um itemId (um por banco).');
  ac.vence = diaMais_(hoje_(), 180);
  chavePluggy_(ac, true); // confere o segredo novo, sem aproveitar chave guardada
  var r = coletar_(ac, {});
  if (!r.contas.length) throw new Error('Nenhuma conta encontrada. ' + r.erros.join('; '));
  comTrava_(function () {
    var lista = lerJson_('PLUGGY_ACESSOS', []).filter(function (a) { return a.id !== ac.id; });
    lista.push(ac);
    guardarJson_('PLUGGY_ACESSOS', lista);
    atualizarBancos_(r.contas);
    historico_('Planilha', 'conectou', 'Bancos', '', '', ac.nome + ': ' + r.contas.length + ' contas');
  });
  return 'Conectado! Encontrei: ' + r.contas.map(function (c) { return c.instituicao + ' (' + (c.tipo === 'cartao' ? 'cartão' : c.tipo === 'poupanca' ? 'poupança' : 'conta') + ')'; }).join(', ') +
    '. Agora, no app, abra Mais › Bancos e diga a qual conta do app cada uma corresponde.' + (r.erros.length ? ' Atenção: ' + r.erros.join('; ') : '');
}

function removerAcessoPluggy(nome) {
  SpreadsheetApp.getUi();
  comTrava_(function () {
    guardarJson_('PLUGGY_ACESSOS', lerJson_('PLUGGY_ACESSOS', []).filter(function (a) { return a.nome !== nome; }));
    excluir_('Bancos', aba_('Bancos').linhas.filter(function (r) { return r.o.acesso === nome; }).map(function (r) { return r.o.id; }), { nome: 'Planilha' });
  });
  return 'Acesso removido. Os lançamentos já feitos continuam no app.';
}

function PAGINA_BANCOS_() {
  return '<!doctype html><meta charset="utf-8"><style>body{font:14px/1.45 system-ui,sans-serif;color:#06202e;margin:4px}label{display:block;margin:12px 0 4px;font-weight:600}' +
    'input,textarea{width:100%;box-sizing:border-box;padding:9px;border:1px solid #c2d3dc;border-radius:8px;font:inherit}button{margin-top:14px;padding:10px 16px;border:0;border-radius:8px;background:#0d5b7d;color:#fff;font:inherit;font-weight:600;cursor:pointer}' +
    'button.s{background:#e6f1f6;color:#06202e;margin:0 0 0 8px;padding:4px 10px}ol{padding-left:18px;margin:8px 0}#r{margin-top:12px;padding:10px;border-radius:8px;background:#e6f1f6;display:none;white-space:pre-wrap}</style>' +
    '<ol><li>Abra <a href="https://passport.pluggy.ai/acesso-api" target="_blank" rel="noopener">Meu Pluggy › Acesso via API</a>.</li><li>Escolha os bancos e clique em <b>Criar acesso</b>.</li><li>Copie os dados para cá.</li></ol><div id="l"></div>' +
    '<label for="n">De quem são essas contas?</label><input id="n" placeholder="Nome">' +
    '<label for="i">Client ID</label><input id="i" autocomplete="off" spellcheck="false"><label for="s">Client Secret</label><input id="s" type="password" autocomplete="off">' +
    '<label for="t">itemId de cada banco (um por linha)</label><textarea id="t" rows="4" spellcheck="false"></textarea><button id="b">Testar e salvar</button><div id="r"></div>' +
    '<script>var $=function(i){return document.getElementById(i)};function msg(t){$("r").style.display="block";$("r").textContent=t}' +
    'function lista(){google.script.run.withSuccessHandler(function(l){$("l").textContent="";l.forEach(function(a){var d=document.createElement("div"),x=document.createElement("button");d.textContent="Já conectado: "+a.nome+" ("+a.contas+" bancos, chave vale até "+a.vence.split("-").reverse().join("/")+")";' +
    'x.className="s";x.textContent="Remover";x.onclick=function(){google.script.run.withSuccessHandler(function(m){msg(m);lista()}).removerAcessoPluggy(a.nome)};d.appendChild(x);$("l").appendChild(d)})}).acessosDoPluggy()}' +
    '$("b").onclick=function(){var b=this;b.disabled=true;msg("Testando…");google.script.run.withSuccessHandler(function(m){b.disabled=false;$("s").value="";msg(m);lista()}).withFailureHandler(function(e){b.disabled=false;msg(e.message)})' +
    '.salvarAcessoPluggy({nome:$("n").value,id:$("i").value,secret:$("s").value,itens:$("t").value})};lista()</script>';
}
