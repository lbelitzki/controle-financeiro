// Imita o pedaço do Google Apps Script que o Code.gs usa, para testar sem planilha de verdade.
// Também reproduz as "pegadinhas" do Sheets: texto que vira data, limite de linhas e colunas etc.
import { createHash } from 'node:crypto';

const numeroParaData = (D, a, m, d) => new D(Date.UTC(a, m - 1, d, 3)); // meia-noite em Brasília

export function criarGoogle({ agora = '2026-12-25T15:00:00Z', pluggy = null } = {}) {
  const g = { agora: new Date(agora).getTime(), props: {}, cache: {}, abas: [], arquivos: [], gatilhos: [], emails: [], alertas: [], logs: [], chamadas: 0, dormiu: 0, pluggy, ui: true, travado: false, gravacoes: 0 };

  class DataFalsa extends Date {
    constructor(...a) { if (a.length) super(...a); else super(g.agora); }
    static now() { return g.agora; }
  }

  // O que o Sheets faz com um valor gravado, conforme o formato da célula.
  const converter = (v, formato) => {
    if (typeof v !== 'string') return v;
    if (v.startsWith("'")) return v.slice(1);
    if (/^[=+]/.test(v)) return '#FÓRMULA!';
    if (formato === '@' || v === '') return v;
    let m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v))) return numeroParaData(DataFalsa, +m[1], +m[2], +m[3]);
    if ((m = /^(\d{4})-(\d{1,2})$/.exec(v))) return numeroParaData(DataFalsa, +m[1], +m[2], 1);
    if ((m = /^(\d{1,2})\/(\d{1,2})$/.exec(v))) return numeroParaData(DataFalsa, 2026, +m[2] > 12 ? +m[1] : +m[2], +m[2] > 12 ? +m[2] : +m[1]);
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
  };

  class Aba {
    constructor(nome) { this.nome = nome; this.linhas = 1000; this.colunas = 26; this.v = []; this.f = []; }
    getName() { return this.nome; }
    getLastRow() { let u = 0; this.v.forEach((l, i) => { if (l && l.some((x) => x !== '' && x !== undefined)) u = i + 1; }); return u; }
    getLastColumn() { let u = 0; this.v.forEach((l) => l && l.forEach((x, j) => { if (x !== '' && x !== undefined) u = Math.max(u, j + 1); })); return u; }
    getMaxRows() { return this.linhas; }
    getMaxColumns() { return this.colunas; }
    insertRowsAfter(_, n) { this.linhas += n; return this; }
    insertColumnsAfter(_, n) { this.colunas += n; return this; }
    deleteRows(i, n) { if (i < 1 || i + n - 1 > this.linhas) throw new Error('Linhas fora da planilha'); this.v.splice(i - 1, n); this.f.splice(i - 1, n); this.linhas -= n; g.gravacoes++; return this; }
    deleteRow(i) { return this.deleteRows(i, 1); }
    setFrozenRows() { return this; }
    getRange(l, c, nl = 1, nc = 1) {
      if (l < 1 || c < 1 || nl < 1 || nc < 1) throw new Error(`Intervalo inválido (${l},${c},${nl},${nc}) em ${this.nome}`);
      if (l + nl - 1 > this.linhas || c + nc - 1 > this.colunas) throw new Error(`As coordenadas estão fora das dimensões da página (${this.nome})`);
      return new Faixa(this, l, c, nl, nc);
    }
  }
  class Faixa {
    constructor(a, l, c, nl, nc) { Object.assign(this, { a, l, c, nl, nc }); }
    getValues() { const r = []; for (let i = 0; i < this.nl; i++) { const li = this.a.v[this.l - 1 + i] || []; r.push(Array.from({ length: this.nc }, (_, j) => li[this.c - 1 + j] ?? '')); } return r; }
    setValues(m) {
      if (m.length !== this.nl || m.some((x) => x.length !== this.nc)) throw new Error('Número de linhas ou colunas não bate com o intervalo');
      g.gravacoes++;
      m.forEach((li, i) => { const y = this.l - 1 + i; const alvo = this.a.v[y] = this.a.v[y] || []; const fo = this.a.f[y] || [];
        li.forEach((v, j) => { if (v === undefined || (v !== null && typeof v === 'object' && !(v instanceof Date))) throw new Error('Valor estranho na célula'); const x = this.c - 1 + j; while (alvo.length < x) alvo.push(''); alvo[x] = converter(v, fo[x]); }); });
      return this;
    }
    formatar(fn) { for (let i = 0; i < this.nl; i++) { const fo = this.a.f[this.l - 1 + i] = this.a.f[this.l - 1 + i] || []; for (let j = 0; j < this.nc; j++) fo[this.c - 1 + j] = fn(i, j); } return this; }
    setNumberFormat(x) { return this.formatar(() => x); }
    setNumberFormats(m) { if (m.length !== this.nl || m[0].length !== this.nc) throw new Error('Formatos não batem com o intervalo'); return this.formatar((i, j) => m[i][j]); }
    getValue() { return this.getValues()[0][0]; }
    setValue(v) { return this.setValues([[v]]); }
    setFontWeight() { return this; }
    setBackground() { return this; }
  }

  const ss = {
    getSheetByName: (n) => g.abas.find((a) => a.nome === n) || null,
    insertSheet: (n) => { const a = new Aba(n); g.abas.push(a); return a; },
    deleteSheet: (a) => { g.abas = g.abas.filter((x) => x !== a); },
    getSheets: () => g.abas, getSpreadsheetTimeZone: () => 'America/Sao_Paulo', getUrl: () => 'https://docs.google.com/spreadsheets/d/FALSA/edit', getId: () => 'FALSA', getName: () => 'Finanças de teste'
  };
  const Ui = { ButtonSet: { OK: 1 }, alert: (...a) => { g.alertas.push(a.slice(0, 2).join('\n')); }, createMenu: () => { const m = { addItem: () => m, addSeparator: () => m, addToUi: () => {} }; return m; }, showModalDialog: () => {} };
  const partes = (d, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  const pastas = {};
  const arquivo = (nome, criado) => { const f = { nome, criado, lixo: false, getName: () => nome, getDateCreated: () => new DataFalsa(criado), setTrashed: (x) => { f.lixo = x; }, makeCopy: (n, p) => { const c = arquivo(n, g.agora); p.arqs.push(c); g.arquivos.push(c); return c; } }; return f; };
  const resposta = (r) => ({ getResponseCode: () => r.codigo ?? 200, getContentText: () => typeof r.corpo === 'string' ? r.corpo : JSON.stringify(r.corpo ?? {}) });
  const pedir = (p) => { g.chamadas++; if (!g.pluggy) throw new Error('Sem internet no teste'); return resposta(g.pluggy({ metodo: (p.method || 'get').toLowerCase(), url: p.url, corpo: p.payload ? JSON.parse(p.payload) : null, chave: p.headers?.['X-API-KEY'] })); };

  const globais = {
    Date: DataFalsa,
    SpreadsheetApp: { getActive: () => ss, flush: () => {}, getUi: () => { if (!g.ui) throw new Error('Cannot call SpreadsheetApp.getUi() from this context.'); return Ui; } },
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({ ...g.props }), getProperty: (k) => g.props[k] ?? null, setProperty: (k, v) => { if (String(v).length > 9000) throw new Error('Propriedade grande demais'); g.props[k] = String(v); }, deleteProperty: (k) => { delete g.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => g.cache[k] ?? null, put: (k, v) => { g.cache[k] = v; }, remove: (k) => { delete g.cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => { if (g.travado) return false; g.travado = true; return true; }, waitLock: () => { if (g.travado) throw new Error('trava ocupada'); g.travado = true; }, releaseLock: () => { g.travado = false; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), sleep: (ms) => { g.dormiu += ms; }, DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
      computeDigest: (_, s) => [...createHash('sha256').update(s, 'utf8').digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (x) => (typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x.map((b) => b & 255))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      formatDate: (d, tz, f) => { const p = partes(d, tz); return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute); }
    },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t) => ({ texto: t, setMimeType() { return this; } }) },
    HtmlService: { createHtmlOutput: (h) => ({ h, setWidth() { return this; }, setHeight() { return this; } }) },
    UrlFetchApp: { fetch: (url, o = {}) => pedir({ url, ...o }), fetchAll: (l) => l.map(pedir) },
    ScriptApp: {
      getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/FALSO/exec' }), getProjectTriggers: () => [...g.gatilhos],
      deleteTrigger: (t) => { g.gatilhos = g.gatilhos.filter((x) => x !== t); },
      newTrigger: (fn) => { const t = { fn, hora: null, getHandlerFunction: () => fn, timeBased: () => t, everyDays: () => t, inTimezone: (z) => { t.fuso = z; return t; }, atHour: (h) => { t.hora = h; return t; }, create: () => { g.gatilhos.push(t); return t; } }; return t; }
    },
    DriveApp: {
      getFolderById: (id) => { if (!pastas[id]) throw new Error('Pasta não encontrada'); return pastas[id]; },
      createFolder: (nome) => { const id = 'pasta' + Object.keys(pastas).length, p = { arqs: [], getId: () => id, isTrashed: () => false, getName: () => nome, getFiles: () => { let i = 0; return { hasNext: () => i < p.arqs.length, next: () => p.arqs[i++] }; } }; pastas[id] = p; return p; },
      getFileById: () => arquivo('Finanças de teste', g.agora)
    },
    MailApp: { sendEmail: (para, assunto, corpo) => g.emails.push({ para, assunto, corpo }) },
    Logger: { log: (t) => g.logs.push(t) }
  };

  // Cada chamada carrega o script do zero, como o Google faz a cada execução.
  g.carregar = (codigo, extras = {}) => {
    const nomes = [...codigo.matchAll(/^function (\w+)\(/gm)].map((m) => m[1]);
    const todos = { ...globais, ...extras };
    return new Function(...Object.keys(todos), codigo + `\nreturn { ${nomes.join(', ')} };`)(...Object.values(todos));
  };
  g.rodar = (codigo, nome, ...args) => g.carregar(codigo)[nome](...args);
  g.post = (codigo, corpo) => { const ui = g.ui; g.ui = false; try { return JSON.parse(g.rodar(codigo, 'doPost', { postData: { contents: JSON.stringify(corpo) } }).texto); } finally { g.ui = ui; } };
  g.aba = (n) => ss.getSheetByName(n);
  g.objetos = (n) => { const a = g.aba(n); if (!a || !a.getLastRow()) return []; const [cab, ...ls] = a.getRange(1, 1, a.getLastRow(), a.getLastColumn()).getValues(); return ls.map((l) => Object.fromEntries(cab.map((c, i) => [c, l[i]]))); };
  g.ss = ss;
  return g;
}

// Planilha como a versão antiga (api 2) deixava, com dados inventados.
export function planilhaAntiga(g, { lancamentos = [], extras = {} } = {}) {
  const abas = {
    Contas: [['id', 'nome', 'tipo', 'banco', 'titular', 'fechamento', 'vencimento', 'conta_pagamento', 'saldo_inicial', 'data_saldo', 'cor', 'ativo'],
      ['corrente', 'Banco Azul', 'conta', 'Banco Azul', 'Ana', '', '', '', 1000, '2026-11-30', '#3366AA', 'sim'],
      ['corrente2', 'Banco Verde', 'conta', 'Banco Verde', 'Beto', '', '', '', 500, '2026-11-30', '#33AA66', 'sim'],
      ['cartao', 'Cartão Azul', 'cartao', 'Banco Azul', 'Ana', 28, 7, 'corrente', '', '', '#223355', 'sim'],
      ['cartao2', 'Cartão Roxo', 'cartao', 'Banco Roxo', 'Beto', 8, 14, '', '', '', '#8833AA', 'sim']],
    Categorias: [['nome', 'tipo', 'cor', 'icone'], ...['Mercado', 'Restaurante', 'Combustível', 'Veículo', 'Transporte', 'Casa', 'Saúde', 'Assinaturas', 'Compras online', 'Compras', 'Seguros', 'Tarifas', 'Pix enviado', 'Financiamentos', 'Viagem e lazer', 'Outros'].map((n) => [n, 'despesa', '#445566', '🛒']),
      ...['Salário', 'Pix recebido', 'Reembolso', 'Outros'].map((n) => [n, 'entrada', '#117755', '💰'])],
    Lancamentos: [['id', 'data', 'tipo', 'descricao', 'categoria', 'valor', 'conta', 'destino', 'parcela', 'parcelas', 'grupo', 'fatura', 'origem', 'obs', 'criado_em'],
      ...lancamentos.map((l) => ['id', 'data', 'tipo', 'descricao', 'categoria', 'valor', 'conta', 'destino', 'parcela', 'parcelas', 'grupo', 'fatura', 'origem', 'obs', 'criado_em'].map((c) => l[c] ?? ''))],
    ...extras
  };
  for (const [n, m] of Object.entries(abas)) {
    const a = g.ss.insertSheet(n);
    a.getRange(1, 1, m.length, m[0].length).setNumberFormat('@').setValues(m);
    m[0].forEach((c, j) => { if (/^(valor|parcelas?|fechamento|vencimento|saldo_inicial)$/.test(c)) m.slice(1).forEach((l, i) => { a.f[i + 1][j] = 'General'; }); });
  }
  g.props.TOKEN = 'token-antigo-de-teste';
}
