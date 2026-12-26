// Lê extrato em OFX ou CSV no próprio aparelho (o arquivo não vai para lugar nenhum) e devolve as linhas.
import { arred, dataOk, norm } from './util.js';

export async function lerArquivo(arquivo, cartao) {
  if (arquivo.size > 3e6) throw new Error('Arquivo grande demais. Exporte um período menor.');
  return lerTexto(decodificar(new Uint8Array(await arquivo.arrayBuffer())), cartao);
}
export function decodificar(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}
export async function lerTexto(texto, cartao) {
  if (/^%PDF/.test(texto)) throw new Error('PDF não dá para importar. No app do banco, exporte o extrato em OFX ou CSV.');
  const r = /<OFX>/i.test(texto) ? ofx(texto) : csv(texto, cartao), vistos = {}, itens = [];
  for (const i of r.itens) {
    const chave = i.fitid ? `${i.fitid}|${i.data}|${i.valor}` : `${i.data}|${i.descricao}|${i.valor}|${i.sentido}`, n = (vistos[chave] = (vistos[chave] || 0) + 1);
    if (i.fitid && n > 1) continue; // o banco repetiu a mesma linha
    itens.push({ id: 'x' + (await resumoDe(chave + (n > 1 ? '#' + n : ''))), data: i.data, descricao: i.descricao.slice(0, 200) || 'Sem descrição', valor: i.valor, sentido: i.sentido });
  }
  if (!itens.length) throw new Error('Não encontrei lançamentos neste arquivo.');
  return { ...r, itens: itens.sort((a, b) => a.data.localeCompare(b.data)) };
}
async function resumoDe(s) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join(''); }

// 1.234,56 · 1,234.56 · -12.3: o último separador é o dos centavos
export function numero(s) {
  s = String(s ?? '').replace(/[^\d.,-]/g, '');
  const v = s.lastIndexOf(','), p = s.lastIndexOf('.'), dec = v > p ? ',' : '.';
  s = s.split(dec === ',' ? '.' : ',').join('');
  const i = s.lastIndexOf(dec);
  return i < 0 ? parseFloat(s) : parseFloat(s.slice(0, i).split(dec).join('') + '.' + s.slice(i + 1));
}
const simbolos = (s) => s.replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[e])).replace(/\s+/g, ' ').trim();

function ofx(t) {
  const campo = (bloco, nome) => { const m = new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i').exec(bloco); return m ? simbolos(m[1]) : ''; };
  const dia = (s) => (/^\d{8}/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : '');
  const itens = t.split(/<STMTTRN>/i).slice(1).map((b) => {
    b = b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
    const v = numero(campo(b, 'TRNAMT')), memo = campo(b, 'MEMO'), nome = campo(b, 'NAME');
    return { fitid: campo(b, 'FITID'), data: dia(campo(b, 'DTPOSTED')), descricao: nome && memo && !norm(memo).includes(norm(nome)) ? `${nome} ${memo}` : memo || nome, valor: arred(Math.abs(v)), sentido: v < 0 ? 'saida' : 'entrada' };
  }).filter((i) => dataOk(i.data) && i.valor > 0);
  const saldo = numero(campo(t.split(/<LEDGERBAL>/i)[1] || '', 'BALAMT'));
  return { itens, formato: 'OFX', final: campo(t, 'ACCTID').slice(-4), saldo: isNaN(saldo) ? null : saldo };
}

export function linhasCsv(t) {
  t = t.replace(/^\ufeff/, '');
  const amostra = t.split(/\r?\n/).slice(0, 15).join('\n'), sep = [';', '\t', ','].sort((a, b) => amostra.split(b).length - amostra.split(a).length)[0];
  const saida = []; let l = [''], aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) { if (c === '"') { if (t[i + 1] === '"') { l[l.length - 1] += '"'; i++; } else aspas = false; } else l[l.length - 1] += c; }
    else if (c === '"') aspas = true;
    else if (c === sep) l.push('');
    else if (c === '\n') { saida.push(l); l = ['']; }
    else if (c !== '\r') l[l.length - 1] += c;
  }
  saida.push(l);
  return saida.map((x) => x.map((c) => c.trim())).filter((x) => x.some(Boolean));
}
function dataDe(s) {
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(s);
  return m ? `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
}
function csv(t, cartao) {
  const ls = linhasCsv(t), acha = (cab, res) => { for (const re of res) { const i = cab.findIndex((c) => re.test(norm(c))); if (i >= 0) return i; } return -1; };
  const h = ls.findIndex((l) => { const c = l.map(norm); return c.some((x) => /^(data|date)/.test(x)) && c.some((x) => /valor|amount|debito|credito|value/.test(x)); });
  if (h < 0) throw new Error('Não reconheci as colunas deste CSV (preciso de data, descrição e valor).');
  const cab = ls[h], iD = acha(cab, [/^(data|date)/]), iV = acha(cab, [/^(valor|amount|value)/, /valor/]), iDeb = acha(cab, [/^debito/, /saida/]), iCre = acha(cab, [/^credito/, /entrada/]);
  const iT = acha(cab, [/^(descricao|description|title|titulo|estabelecimento|historico|lancamento)/, /descri|historico|estabelec|title/]), iId = acha(cab, [/^(identificador|id|fitid)$/]);
  if (iT < 0) throw new Error('Não achei a coluna de descrição neste CSV.');
  let itens = ls.slice(h + 1).map((l) => {
    const deb = iDeb >= 0 ? numero(l[iDeb]) : NaN, cre = iCre >= 0 ? numero(l[iCre]) : NaN, v = iV >= 0 ? numero(l[iV]) : deb ? -Math.abs(deb) : cre ? Math.abs(cre) : NaN;
    return { fitid: iId >= 0 ? l[iId] : '', data: dataDe(l[iD] || ''), descricao: (l[iT] || '').replace(/\s+/g, ' '), v };
  }).filter((i) => dataOk(i.data) && i.v);
  // Na fatura do cartão a compra costuma vir positiva; na conta, a saída vem negativa. No cartão, o sinal da maioria é o das compras.
  const compraPositiva = cartao && itens.filter((i) => i.v > 0).length >= itens.length / 2;
  itens = itens.map(({ v, ...i }) => ({ ...i, valor: arred(Math.abs(v)), sentido: (compraPositiva ? v > 0 : v < 0) ? 'saida' : 'entrada' }));
  return { itens, formato: 'CSV', final: '', saldo: null };
}
