// Utilidades: datas, números, texto e montagem segura de HTML.

export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/* ------------------------------------------------------------------ datas */
export const pad = (n) => String(n).padStart(2, '0');
export function hoje() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export const mesAtual = () => hoje().slice(0, 7);
export function somaMes(ym, n) { const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`; }
export const ultimoDia = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const noMes = (ym, dia) => `${ym}-${pad(Math.min(dia, ultimoDia(ym)))}`;
// mesma data k meses depois (31/01 + 1 = 28/02)
export const somaMesData = (d, k) => noMes(somaMes(d.slice(0, 7), k), +d.slice(8, 10));
export function somaDias(d, n) { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
export const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
export const dataOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && somaDias(d, 0) === d;

export const nomeMes = (ym, longo) => { const [y, m] = ym.split('-').map(Number); return longo ? `${MESES_LONGOS[m - 1]} de ${y}` : `${MESES[m - 1]}/${String(y).slice(2)}`; };
export const soMes = (ym) => MESES_LONGOS[+ym.slice(5, 7) - 1];
export const dataCurta = (d) => (d ? `${+d.slice(8, 10)} ${MESES[+d.slice(5, 7) - 1]}` + (d.slice(0, 4) === hoje().slice(0, 4) || Math.abs(diasEntre(hoje(), d)) < 120 ? '' : ' ' + d.slice(0, 4)) : '');
export const dataBr = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
export function dataLonga(d) {
  const dif = diasEntre(hoje(), d), dt = new Date(d + 'T12:00:00');
  return (dif === 0 ? 'hoje, ' : dif === -1 ? 'ontem, ' : dif === 1 ? 'amanhã, ' : SEMANA[dt.getDay()] + ', ') + `${dt.getDate()} de ${MESES_LONGOS[dt.getMonth()]}` + (d.slice(0, 4) === hoje().slice(0, 4) ? '' : ' de ' + d.slice(0, 4));
}
export function quando(d) {
  const n = diasEntre(hoje(), d);
  if (n === 0) return 'hoje'; if (n === 1) return 'amanhã'; if (n === -1) return 'ontem';
  return n > 0 ? (n < 45 ? `em ${n} dias` : `em ${Math.round(n / 30.4)} meses`) : (n > -45 ? `há ${-n} dias` : `há ${Math.round(-n / 30.4)} meses`);
}
export function haQuanto(iso) {
  if (!iso) return 'nunca';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return min < 2 ? 'agora há pouco' : min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : quando(new Date(iso).toLocaleDateString('sv'));
}

/* ---------------------------------------------------------------- números */
export const arred = (v) => Math.round((+v || 0) * 100) / 100;
const fmt = (n, casas) => Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export function brl(v, sinal) { const n = arred(v); return (n < 0 ? '− ' : sinal && n > 0 ? '+ ' : '') + 'R$ ' + fmt(n, 2); }
export function brlCurto(v) { const n = +v || 0, a = Math.abs(n); return (n < 0 ? '−' : '') + (a >= 1000 ? 'R$ ' + (a / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(a)); }
export const dec = (v, casas = 1) => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
export const inteiro = (v) => Math.round(+v || 0).toLocaleString('pt-BR');
export function lerValor(s) {
  s = String(s ?? '').trim().replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 1.500 = mil e quinhentos
  return /^-?\d*\.?\d*$/.test(s) ? parseFloat(s) : NaN;
}
export const num = (v) => (typeof v === 'number' ? v : lerValor(v)) || 0;
export const paraCampo = (v, casas = 2) => (v === '' || v === null || v === undefined || isNaN(v) ? '' : (+v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
export const pct = (a, b) => (b > 0.004 ? Math.round((a / b) * 100) : 0);
export const plural = (n, um, varios) => `${inteiro(n)} ${n === 1 ? um : varios}`;

/* ------------------------------------------------------------------ texto */
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const novoId = (p) => p + Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(36)).join('').slice(0, 6);
export const corOk = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#7A8B96');

/* ------------------------------------------------------------ HTML seguro */
// html`...` escapa tudo que é inserido; só o que já é Html (ou cru()) passa direto.
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const inserir = (v) => (v instanceof Html ? v.s : Array.isArray(v) ? v.map(inserir).join('') : v === null || v === undefined || v === false || v === true ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]));
export function html(partes, ...vals) { let s = partes[0]; for (let i = 0; i < vals.length; i++) s += (typeof vals[i] === 'boolean' && /aria-[a-z]+="$/.test(partes[i]) ? vals[i] : inserir(vals[i])) + partes[i + 1]; return new Html(s); } // aria-x="${sim/não}" vira true/false
export const cru = (s) => new Html(s);
export const vazioHtml = (h) => !h || (h instanceof Html && !h.s.trim());

// Único ponto do app que escreve HTML na página (o navegador bloqueia qualquer outro, via Trusted Types).
const politica = globalThis.trustedTypes?.createPolicy('financas', { createHTML: (s) => s, createScriptURL: (u) => { if (u !== 'sw.js') throw new Error('script não permitido'); return u; } });
export const pintar = (el, h) => { const s = inserir(h); el.innerHTML = politica ? politica.createHTML(s) : s; };
export const urlScript = (u) => (politica ? politica.createScriptURL(u) : u);
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
