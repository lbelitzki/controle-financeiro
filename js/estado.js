// Estado do app: dados da planilha + o que ainda está na fila. A tela sempre mostra a soma dos dois.
import * as cofre from './cofre.js';
import { pedir, ErroApi } from './api.js';
import { aplicar, inverso } from './fila.js';
import { montar } from './regras.js';

export const VERSAO = '2.0.0';
export const E = { cfg: null, dados: null, B: null, fila: [], falhas: [], ui: {}, sinc: { ocupado: false, erro: '', tipo: '', quando: 0 } };
try { E.ui = JSON.parse(localStorage.getItem('fin_ui')) || {}; } catch { /* preferências estragadas: começa do zero */ }
export function preferir(o) { Object.assign(E.ui, o); try { localStorage.setItem('fin_ui', JSON.stringify(E.ui)); } catch { /* sem espaço */ } }

const ouvintes = new Set();
export const aoMudar = (f) => ouvintes.add(f);
export const avisar = (que = 'dados') => ouvintes.forEach((f) => f(que));
export const antiga = () => !!E.dados && (+E.dados.api || 1) < 3; // planilha ainda sem a atualização: só leitura

function recalcular() { E.B = E.dados ? montar(aplicar(E.dados, E.fila)) : null; }
const guardarFila = () => cofre.guardar('fila', { fila: E.fila, falhas: E.falhas });

export async function carregar() {
  E.cfg = await cofre.ler('cfg');
  if (!E.cfg) { // versão 1 do app: aproveita a conexão que já existia
    try { const v = JSON.parse(localStorage.getItem('cf_config')); if (v?.u && v?.t) { E.cfg = { u: v.u, t: v.t }; await cofre.guardar('cfg', E.cfg); E.dados = JSON.parse(localStorage.getItem('cf_cache')); } } catch { /* nada para aproveitar */ }
    ['cf_config', 'cf_cache', 'cf_ui'].forEach((k) => localStorage.removeItem(k));
  }
  E.dados = E.dados || await cofre.ler('dados');
  const f = await cofre.ler('fila'); E.fila = f?.fila || []; E.falhas = f?.falhas || [];
  recalcular();
}
export function esquecer(tudo) { // tira do aparelho; a planilha não muda
  E.cfg = null; E.dados = null; E.B = null;
  if (tudo) { E.fila = []; E.falhas = []; cofre.apagarTudo(); } else { cofre.apagar('cfg'); cofre.apagar('dados'); }
}
export function trancar() { cofre.trancar(); E.cfg = null; E.dados = null; E.B = null; E.fila = []; E.falhas = []; }

/* ---------------------------------------------------------------- conectar */
export const nomeDoAparelho = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Celular Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Computador' : 'Navegador'; };
export async function conectar(cod, nome) {
  const j = cod.i ? await pedir({ u: cod.u, t: '' }, { acao: 'entrar', convite: cod.i, nome }) : await pedir(cod, { acao: 'registrarAparelho', nome }).catch((e) => { if (e.tipo === 'antiga') return { dados: {} }; throw e; });
  E.cfg = { u: cod.u, t: j.dados.token || cod.t, ...(j.dados.id ? { id: j.dados.id, nome: j.dados.nome } : {}) };
  await cofre.guardar('cfg', E.cfg);
  await sincronizar();
}
// Troca o código compartilhado por uma chave só deste aparelho (dá para desligar um sem mexer nos outros).
async function chavePropria() {
  if (E.cfg.id || !E.dados || antiga()) return;
  const { dados: d } = await pedir(E.cfg, { acao: 'registrarAparelho', nome: nomeDoAparelho() });
  E.cfg = { ...E.cfg, t: d.token || E.cfg.t, id: d.id, nome: d.nome }; await cofre.guardar('cfg', E.cfg);
}

/* ------------------------------------------------------------------ enviar */
let n = 0;
// Vale na tela imediatamente; a planilha recebe em seguida (ou quando a internet voltar).
export function enviar(...ops) {
  if (antiga()) throw new ErroApi('antiga', 'Atualize a planilha para poder salvar por aqui');
  ops = ops.flat().filter((op) => op && !(op.itens && Array.isArray(op.itens) && !op.itens.length) && !(op.ids && !op.ids.length));
  if (!ops.length) return;
  E.fila.push(...ops.map((op) => ({ ...op, _n: Date.now().toString(36) + (++n) })));
  recalcular(); guardarFila(); avisar(); sincronizar();
}
// Igual a enviar, e devolve a função que desfaz.
export function enviarComVolta(...ops) {
  ops = ops.flat().filter(Boolean); const volta = inverso(aplicar(E.dados, E.fila), ops);
  enviar(...ops); return () => enviar(...volta);
}
let rodando = null, outraVez = false, nova = 0;
export function sincronizar() {
  if (!E.cfg) return Promise.resolve();
  if (rodando) { outraVez = true; return rodando; }
  clearTimeout(nova);
  E.sinc.ocupado = true; avisar('sinc');
  rodando = (async () => {
    let tentativas = 0;
    try {
      await chavePropria();
      do {
        outraVez = false;
        const cfg = E.cfg, ops = E.fila.slice(0, 40); let r;
        try { r = await pedir(cfg, { acao: ops.length ? 'lote' : 'ler', enxuto: true, ...(ops.length ? { ops: ops.map(({ _n, ...op }) => op) } : {}) }); }
        catch (e) { if (e.tipo === 'ocupado' && ++tentativas < 5) { await new Promise((ok) => setTimeout(ok, 1500 * tentativas)); outraVez = true; continue; } throw e; }
        if (E.cfg !== cfg) return; // trancou ou desconectou no meio
        (r.resultados || []).forEach((x, i) => { if (!x.ok) E.falhas.push({ erro: x.erro, acao: ops[i].acao, nome: String(ops[i].itens?.[0]?.descricao || ops[i].itens?.[0]?.nome || ops[i].item?.nome || ''), quando: Date.now() }); });
        const foram = new Set(ops.map((o) => o._n)); E.fila = E.fila.filter((o) => !foram.has(o._n));
        receber(r.dados); if (ops.length) guardarFila();
      } while (outraVez || E.fila.length);
      E.sinc.erro = ''; E.sinc.tipo = ''; E.sinc.quando = Date.now(); falhou = 0;
    } catch (e) {
      E.sinc.erro = e.message; E.sinc.tipo = e.tipo || 'erro';
      if (e.tipo === 'acesso') { esquecer(false); E.sinc.tipo = 'acesso'; }
      else if (E.fila.length) nova = setTimeout(sincronizar, Math.min(300, 15 * 2 ** falhou++) * 1000);
    } finally { rodando = null; E.sinc.ocupado = false; avisar(); }
  })();
  return rodando;
}
let falhou = 0;
export function receber(dados) { E.dados = dados; recalcular(); cofre.guardar('dados', dados); }

// Pedidos que precisam de resposta na hora (buscar nos bancos, importar, aparelhos…): só com internet.
export async function pedirAgora(corpo) {
  if (antiga()) throw new ErroApi('antiga', 'Atualize a planilha para usar isto');
  if (E.fila.length) await sincronizar();
  const r = await pedir(E.cfg, { enxuto: true, ...corpo }, 180000);
  if (r.dados?.lancamentos) { receber(r.dados); avisar(); }
  return r.dados;
}
