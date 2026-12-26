// Tudo que fica guardado no aparelho passa por aqui: chave de acesso, cópia dos dados e fila de envio.
// Com PIN, fica cifrado (AES-GCM). O PIN não é guardado: ele só abre a chave que decifra o resto.
const PRE = 'fin_', NOMES = ['cfg', 'dados', 'fila'], VOLTAS = 600000;
const loja = () => globalThis.localStorage;
let info = null, mestra = null;

const sorte = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
const de64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aes = (bruta) => crypto.subtle.importKey('raw', bruta, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function cifrar(chave, bytes) { const iv = sorte(12); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, bytes))); }
async function decifrar(chave, s) { const [iv, c] = s.split('.'); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de64(iv) }, chave, de64(c))); }
const cifrarObj = (chave, o) => cifrar(chave, new TextEncoder().encode(JSON.stringify(o)));
async function chaveDoPin(pin, sal, voltas) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: voltas }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const guardarInfo = () => loja().setItem(PRE + 'cofre', JSON.stringify(info));

export function situacao() { try { info = JSON.parse(loja().getItem(PRE + 'cofre')); } catch { info = null; } return !info ? 'sem_pin' : mestra ? 'aberto' : 'trancado'; }
export const temPin = () => !!info;
export const temBio = () => !!info?.bio;
export const minutos = () => info?.minutos ?? 5;
export function definirMinutos(n) { if (info) { info.minutos = n; guardarInfo(); } }
export function trancar() { if (info) mestra = null; }

export async function ler(nome) {
  const s = loja().getItem(PRE + nome);
  if (!s) return null;
  if (!info) return JSON.parse(s);
  if (!mestra) throw new Error('trancado');
  return JSON.parse(new TextDecoder().decode(await decifrar(mestra, s)));
}
let vez = Promise.resolve(); // uma gravação por vez, na ordem em que foram pedidas
export function guardar(nome, valor) {
  const chave = mestra, protegido = !!info;
  if (protegido && !chave) return vez; // trancou no meio do caminho: o que já estava gravado continua valendo
  const texto = JSON.stringify(valor);
  vez = vez.then(async () => { const s = protegido ? await cifrar(chave, new TextEncoder().encode(texto)) : texto; if (!!info === protegido) loja().setItem(PRE + nome, s); }).catch(() => {});
  return vez;
}
export function apagarTudo() { ['cofre', ...NOMES].forEach((n) => loja().removeItem(PRE + n)); info = null; mestra = null; }
export const apagar = (nome) => loja().removeItem(PRE + nome);

/* ------------------------------------------------------------------- PIN */
export const pinOk = (p) => /^\d{6}$/.test(p) && !/^(\d)\1{5}$/.test(p) && !'01234567890123456789 98765432109876543210'.includes(p);
export async function criarPin(pin) {
  await vez;
  const valores = {}; for (const n of NOMES) valores[n] = await ler(n);
  const bruta = sorte(32), sal = sorte(16), chave = await aes(bruta), prontos = {};
  for (const n of NOMES) if (valores[n] !== null) prontos[n] = await cifrarObj(chave, valores[n]);
  const novo = { v: 1, sal: b64(sal), voltas: VOLTAS, pin: await cifrar(await chaveDoPin(pin, sal, VOLTAS), bruta), minutos: 5, erros: 0, ate: 0 };
  Object.entries(prontos).forEach(([n, s]) => loja().setItem(PRE + n, s)); // tudo de uma vez: não há como parar no meio
  info = novo; mestra = chave; guardarInfo();
}
export const espera = () => Math.max(0, (info?.ate || 0) - Date.now());
async function brutaPeloPin(pin) {
  if (espera()) throw new Error('espere');
  try {
    const bruta = await decifrar(await chaveDoPin(pin, de64(info.sal), info.voltas), info.pin);
    if (info.erros) { info.erros = 0; info.ate = 0; guardarInfo(); }
    return bruta;
  } catch {
    info.erros = (info.erros || 0) + 1;
    if (info.erros >= 5) info.ate = Date.now() + Math.min(3600, 30 * 2 ** (info.erros - 5)) * 1000; // 30 s, 1 min, 2 min… até 1 h
    guardarInfo();
    throw new Error(info.erros >= 5 ? 'espere' : 'errado');
  }
}
export async function abrir(pin) { mestra = await aes(await brutaPeloPin(pin)); }
export async function trocarPin(antigo, novo) {
  const bruta = await brutaPeloPin(antigo), sal = sorte(16);
  info = { ...info, sal: b64(sal), voltas: VOLTAS, pin: await cifrar(await chaveDoPin(novo, sal, VOLTAS), bruta) }; guardarInfo();
}
export async function tirarPin(pin) {
  mestra = await aes(await brutaPeloPin(pin)); await vez;
  const valores = {}; for (const n of NOMES) valores[n] = await ler(n);
  Object.entries(valores).forEach(([n, v]) => { if (v !== null) loja().setItem(PRE + n, JSON.stringify(v)); });
  loja().removeItem(PRE + 'cofre'); info = null; mestra = null;
}

/* ----------------------------------- rosto ou digital (chave de acesso) */
// O aparelho devolve um segredo só depois de reconhecer a pessoa; esse segredo abre a mesma chave do PIN.
export async function bioPossivel() { try { return !!(await globalThis.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } }
async function segredoDoAparelho(id, sal) {
  const r = await navigator.credentials.get({ publicKey: { challenge: sorte(32), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }], userVerification: 'required', timeout: 60000, extensions: { prf: { eval: { first: sal } } } } });
  const s = r.getClientExtensionResults().prf?.results?.first;
  if (!s) throw new Error('sem_suporte');
  return new Uint8Array(s);
}
export async function ligarBio(pin) {
  const bruta = await brutaPeloPin(pin), sal = sorte(32);
  const c = await navigator.credentials.create({ publicKey: { rp: { name: 'Finanças', id: location.hostname }, user: { id: sorte(16), name: 'Finanças', displayName: 'Finanças' }, challenge: sorte(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000, extensions: { prf: { eval: { first: sal } } } } });
  const x = c.getClientExtensionResults().prf, id = new Uint8Array(c.rawId);
  if (!x?.enabled && !x?.results) throw new Error('sem_suporte');
  const segredo = x.results?.first ? new Uint8Array(x.results.first) : await segredoDoAparelho(id, sal);
  info.bio = { id: b64(id), sal: b64(sal), chave: await cifrar(await aes(segredo), bruta) }; guardarInfo();
}
export async function abrirBio() { const b = info.bio; mestra = await aes(await decifrar(await aes(await segredoDoAparelho(de64(b.id), de64(b.sal))), b.chave)); info.erros = 0; info.ate = 0; guardarInfo(); }
export function desligarBio() { if (info?.bio) { delete info.bio; guardarInfo(); } }
