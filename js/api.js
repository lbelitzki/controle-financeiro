// Conversa com a planilha (Apps Script). A chave vai sempre no corpo do pedido, nunca no endereço.
const LOCAIS = ['localhost', '127.0.0.1'];
export function enderecoOk(u) {
  try {
    const x = new URL(u);
    if (x.protocol === 'https:' && x.hostname === 'script.google.com' && /^\/macros\/s\/[\w-]+\/exec$/.test(x.pathname) && !x.search) return true;
    return x.protocol === 'http:' && LOCAIS.includes(x.hostname) && LOCAIS.includes(globalThis.location?.hostname);
  } catch { return false; }
}
export class ErroApi extends Error { constructor(tipo, msg) { super(msg); this.tipo = tipo; } }

export async function pedir(cfg, corpo, tempo = 75000) {
  if (!enderecoOk(cfg.u)) throw new ErroApi('endereco', 'Endereço da planilha inválido');
  const corta = new AbortController(), t = setTimeout(() => corta.abort(), tempo);
  let texto;
  try {
    const r = await fetch(cfg.u, { method: 'POST', body: JSON.stringify({ token: cfg.t, ...corpo }), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: corta.signal });
    texto = await r.text();
  } catch { throw new ErroApi('rede', globalThis.navigator?.onLine === false ? 'Sem internet' : 'A planilha não respondeu'); } finally { clearTimeout(t); }
  let j; try { j = JSON.parse(texto); } catch { throw new ErroApi('resposta', /accounts\.google|ServiceLogin/.test(texto) ? 'A implantação não está aberta para o app. Confira se o acesso é "Qualquer pessoa".' : 'O Google devolveu um erro. Tente de novo em instantes.'); }
  if (!j.ok) throw new ErroApi(j.erro === 'nao_autorizado' ? 'acesso' : j.erro === 'ocupado' ? 'ocupado' : /desconhecida|Atualize o app/.test(j.erro) ? 'antiga' : 'pedido', j.erro === 'ocupado' ? 'A planilha está ocupada' : j.erro);
  return j;
}

// Código de conexão: {u: endereço, t: chave} ou, no convite, {u, i: convite de uso único}.
export function lerCodigo(txt) {
  txt = String(txt || '').trim();
  const m = /[#?&]c=([\w\-=]+)/.exec(txt); if (m) txt = m[1];
  const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(txt.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
  if (!enderecoOk(j.u) || typeof (j.t || j.i) !== 'string') throw new Error('código inválido');
  return j.t ? { u: j.u, t: j.t } : { u: j.u, i: j.i };
}
export const montarConvite = (u, convite) => location.origin + location.pathname + '#c=' + btoa(JSON.stringify({ u, i: convite })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
