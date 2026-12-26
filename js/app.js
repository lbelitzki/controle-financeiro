// Ponto de partida: abre o cofre, escolhe a tela, desenha e mantém tudo em dia.
import { html, pintar, $, $$, urlScript, plural, haQuanto } from './util.js';
import { icone } from './icones.js';
import { E, aoMudar, carregar, esquecer, preferir, sincronizar, trancar } from './estado.js';
import * as cofre from './cofre.js';
import { novosParaConferir } from './novos.js';
import { ouvir, comuns, aviso, confirmar, fecharFolha, temFolha } from './ui.js';
import { pedirPin, fecharPin, telaConectar } from './telas/entrada.js';
import { inicio, bandaAntiga } from './telas/inicio.js';
import { extrato } from './telas/extrato.js';
import { faturas } from './telas/faturas.js';
import { painel } from './telas/painel.js';
import { compromissos, orcamentos } from './telas/compromissos.js';
import { veiculos, veiculo } from './telas/veiculos.js';
import { bancos } from './telas/bancos.js';
import { mais, contas, categorias, planejadas, lembretes, seguranca, historico } from './telas/ajustes.js';

const TELAS = { inicio, extrato, faturas, painel, compromissos, orcamentos, veiculos, veiculo, bancos, mais, contas, categorias, planejadas, lembretes, seguranca, historico };
// [tela, ícone, nome, só no computador]
const ABAS = [['inicio', 'casa', 'Início'], ['extrato', 'lista', 'Extrato'], ['painel', 'grafico', 'Painel'], ['faturas', 'cartao', 'Faturas', 1], ['compromissos', 'agenda', 'Compromissos', 1], ['veiculos', 'carro', 'Veículos', 1], ['bancos', 'banco', 'Bancos', 1], ['mais', 'menu', 'Mais']];
const raiz = $('#app'), doc = document.documentElement;
let modo = '', acoesEntrada = {}, rota = { nome: '', params: [], chave: '' }, novaVersao = null, motivoSaida = '';
const alturas = {};

/* ----------------------------------------------------------------- telas */
function lerRota() {
  let partes = []; try { partes = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent).filter(Boolean); } catch { /* endereço torto: vai para o início */ }
  const nome = Object.hasOwn(TELAS, partes[0] || '') ? partes[0] : 'inicio', params = partes.slice(nome === partes[0] ? 1 : 0);
  return { nome, params, chave: [nome, ...params].join('/') };
}
// Atalhos do ícone do app (segurar o dedo nele): abrem o lançamento por cima do Início.
function atalho() {
  const m = /^#\/lancar(?:\/(entrada|transferencia|abastecer|manutencao))?$/.exec(location.hash); if (!m) return '';
  history.replaceState(null, '', '#/inicio'); return m[1] || 'despesa';
}
const abrirAtalho = (qual) => { if (qual && E.B) comuns.novo({ dataset: { id: qual } }); };
function navegar() {
  if (modo !== 'app') return;
  const quer = atalho(), antes = rota, t0 = TELAS[antes.nome]; alturas[antes.nome] = scrollY; rota = lerRota();
  if (antes.nome !== rota.nome) t0?.sair?.();
  if (temFolha()) fecharFolha(); esconderDica();
  desenhar(); scrollTo(0, antes.nome === rota.nome && antes.params[0] === rota.params[0] ? Math.min(scrollY, 0) || alturas[antes.nome] * (rota.nome === 'veiculo' || rota.nome === 'faturas' ? 1 : 0) : t0?.volta === rota.nome ? alturas[rota.nome] || 0 : 0);
  if (antes.nome !== rota.nome) { TELAS[rota.nome].entrar?.(); if (antes.nome) $('#tela')?.focus({ preventScroll: true }); }
  abrirAtalho(quer);
}
function moldura() {
  pintar(raiz, html`<nav class="nav" aria-label="Principal"><p class="nav-marca">Finanças</p><button type="button" class="nav-novo" data-a="novo" aria-label="Novo lançamento">${icone('mais')}<span>Lançar</span></button>${ABAS.map(([k, ic, n, largo]) => html`<a href="#/${k}" data-aba="${k}" class="${largo ? 'so-largo' : ''}">${icone(ic)}<span>${n}</span><em class="conta" hidden></em></a>`)}</nav>
    <div class="corpo"><header class="topo" id="topo"></header><div id="faixas"></div><main id="tela" tabindex="-1"></main></div>`);
}
const t = () => TELAS[rota.nome];
function topo() {
  const s = E.sinc, pend = E.fila.length, tit = typeof t().titulo === 'function' ? t().titulo(rota.params) : t().titulo, est = s.ocupado ? 'Atualizando…' : s.erro ? `${s.erro}${pend ? `. ${plural(pend, 'alteração guardada', 'alterações guardadas')} aqui` : ''}` : s.quando ? 'Atualizado ' + haQuanto(new Date(s.quando).toISOString()) : '';
  pintar($('#topo'), html`${t().volta ? html`<a class="redondo" href="#/${t().volta}" aria-label="Voltar">${icone('esquerda')}</a>` : ''}<div class="topo-meio"><h1>${tit}</h1>${rota.nome === 'inicio' ? html`<p class="${s.erro ? 't-atencao' : ''}">${est}</p>` : ''}</div>
    <button type="button" class="redondo" data-a="olho" aria-pressed="${!!E.ui.oculto}" aria-label="${E.ui.oculto ? 'Mostrar valores' : 'Esconder valores'}">${icone(E.ui.oculto ? 'fechado' : 'olho')}</button><button type="button" class="redondo ${s.erro ? 'com-erro' : ''}" data-a="sincronizar" aria-label="Atualizar. ${est}" title="${est}">${icone(s.erro ? 'nuvem' : 'girar', s.ocupado ? 'girando' : '')}${pend ? html`<em class="conta">${pend}</em>` : ''}</button>`);
  const aba = rota.nome === 'veiculo' ? 'veiculos' : ABAS.some(([k]) => k === rota.nome) ? rota.nome : 'mais', escondida = ABAS.some(([k, , , l]) => k === aba && l), n = E.B ? novosParaConferir(E.B).length : 0;
  $$('.nav [data-aba]').forEach((a) => { const k = a.dataset.aba; if (k === aba) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); a.classList.toggle('dentro', k === 'mais' && escondida); const c = $('.conta', a), v = k === 'bancos' || k === 'mais' ? n : 0; c.hidden = !v; c.textContent = v || ''; });
  document.title = rota.nome === 'inicio' ? 'Finanças' : `${tit} · Finanças`;
}
function faixas() {
  const s = E.sinc, p = E.fila.length;
  pintar($('#faixas'), html`${novaVersao ? html`<button type="button" class="faixa toque" data-a="atualizarApp">${icone('brilho')}<p><b>Tem uma versão nova do app.</b> Toque para atualizar.</p></button>` : ''}${bandaAntiga()}${s.erro && p && !s.ocupado ? html`<div class="faixa">${icone('nuvem')}<p><b>${plural(p, 'alteração esperando', 'alterações esperando')} para enviar.</b> ${s.erro}. O app tenta de novo sozinho.</p></div>` : ''}`);
}
let ultima = '';
function desenhar() {
  if (modo !== 'app') return;
  const tela = $('#tela'), mesma = ultima === rota.chave, foco = document.activeElement, id = mesma && tela.contains(foco) ? foco.id : '', pos = id && /^(text|search|)$/.test(foco.type || 'x') ? foco.selectionStart : null;
  const abertos = mesma ? $$('details', tela).map((d) => d.open) : [], rolados = $$('[data-rola]', tela).map((x) => [x.dataset.rola, x.scrollLeft]);
  topo(); faixas();
  if (!E.B) { pintar(tela, E.sinc.erro ? html`<div class="vazio"><p>${E.sinc.erro}</p><button type="button" class="btn" data-a="sincronizar">Tentar de novo</button></div>` : html`<div class="carregando" role="status"><i></i><i></i><i></i><p>Buscando seus dados na planilha…</p></div>`); ultima = ''; return; }
  tela.className = 'tela-' + rota.nome;
  try { pintar(tela, t().desenhar(rota.params)); }
  catch (e) { console.error(e); pintar(tela, html`<div class="vazio"><p>Algo deu errado ao montar esta tela.</p><small>${e.message}</small><a class="btn" href="#/inicio">Voltar ao início</a></div>`); }
  if (abertos.length) { const ds = $$('details', tela); if (ds.length === abertos.length) ds.forEach((d, i) => { d.open = abertos[i]; }); }
  rolados.forEach(([k, x]) => { const el = $(`[data-rola="${CSS.escape(k)}"]`, tela); if (el) { el.scrollLeft = x; el.dataset.visto = '1'; } });
  $$('.fichas.rola', tela).forEach((f) => { const a = $('[aria-pressed="true"],[aria-current]', f); if (a && !f.dataset.visto) f.scrollLeft = Math.max(0, a.offsetLeft - f.clientWidth / 2 + a.clientWidth / 2); });
  if (id) { const el = document.getElementById(id); el?.focus({ preventScroll: true }); if (pos !== null) try { el.setSelectionRange(pos, pos); } catch { /* campo sem cursor */ } }
  ultima = rota.chave;
}
comuns.redesenhar = desenhar;
aoMudar((que) => {
  if (modo !== 'app') return;
  if (!E.cfg) { motivoSaida = E.sinc.tipo === 'acesso' ? 'Este aparelho foi desligado ou a chave mudou. Os dados daqui foram apagados; conecte de novo para continuar.' : ''; return comecar(); }
  if (que === 'sinc') { topo(); faixas(); } else desenhar();
});

/* ----------------------------------------------------------- ações gerais */
Object.assign(comuns, {
  olho: () => { preferir({ oculto: !E.ui.oculto }); aparencia(); topo(); },
  sincronizar: async () => { await sincronizar(); if (E.sinc.erro) aviso(E.sinc.erro, { erro: true }); else if (modo === 'app') aviso('Tudo atualizado'); },
  atualizarApp: () => { novaVersao?.postMessage('trocar'); }, tema: () => aparencia(), inicioDoApp: () => comecar()
});
function aparencia() {
  const m = E.ui.tema || '', escuro = m === 'escuro' || (!m && matchMedia('(prefers-color-scheme: dark)').matches);
  if (m) doc.dataset.tema = m; else delete doc.dataset.tema;
  doc.classList.toggle('oculto', !!E.ui.oculto); $$('meta[name="theme-color"]').forEach((x) => { x.content = escuro ? '#06202E' : '#EEF5F9'; });
}
ouvir(raiz, (nome) => (modo === 'entrada' ? acoesEntrada[nome] : TELAS[rota.nome]?.acoes?.[nome] || comuns[nome]));
addEventListener('hashchange', () => { if (!pegarConvite()) navegar(); else comecar(); });
addEventListener('keydown', (ev) => { if (modo === 'app' && ev.key === 'n' && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !temFolha() && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { ev.preventDefault(); comuns.novo(); } });

/* ----------------------------------------------------- dica dos gráficos */
const dica = $('#dica'); let dono = null;
function esconderDica() { dica.hidden = true; dono = null; }
function mostrarDica(el) {
  let d; try { d = JSON.parse(el.dataset.dica); } catch { return; }
  const novo = (tag, texto, cls) => { const x = document.createElement(tag); if (texto) x.textContent = texto; if (cls) x.className = cls; return x; };
  dica.replaceChildren(novo('b', d[0]), ...d[1].map(([n, v, cor]) => { const p = novo('p'), nome = novo('span', n); if (cor) { const i = novo('i'); i.style.setProperty('--c', cor); p.append(i); } p.append(nome, novo('strong', v, 'v')); return p; }));
  dica.hidden = false; dono = el; const r = el.getBoundingClientRect(), w = dica.offsetWidth, h = dica.offsetHeight;
  dica.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; dica.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px';
}
const comDica = (ev) => ev.target.closest?.('[data-dica]');
raiz.addEventListener('pointerover', (ev) => { if (ev.pointerType !== 'mouse') return; const el = comDica(ev); if (el) mostrarDica(el); else esconderDica(); });
raiz.addEventListener('pointerleave', esconderDica);
raiz.addEventListener('focusin', (ev) => { const el = comDica(ev); if (el && el.matches(':focus-visible')) mostrarDica(el); });
raiz.addEventListener('focusout', esconderDica);
raiz.addEventListener('click', (ev) => { const el = comDica(ev); if (el && !el.dataset.a && el !== dono) mostrarDica(el); else if (!el) esconderDica(); });
addEventListener('scroll', esconderDica, { passive: true });

/* ----------------------------------------------------- abrir e bloquear */
let convite = '';
function pegarConvite() { // o convite sai do endereço na hora, para não ficar no histórico do navegador
  const m = /[#&]c=([\w\-=]+)/.exec(location.hash); if (!m) return false;
  convite = m[1]; history.replaceState(null, '', location.pathname + location.search); return true;
}
function comecar() {
  modo = ''; fecharFolha(); fecharPin(); esconderDica(); raiz.replaceChildren();
  if (cofre.situacao() !== 'trancado') return abrir();
  pedirPin({ titulo: 'Finanças', texto: 'Digite seu PIN', bio: cofre.temBio(), rodape: html`<button type="button" class="btn texto-btn" data-a="esqueci">Esqueci o PIN</button>`, acoes: { esqueci },
    pronto: async (pin) => { if (pin) await cofre.abrir(pin); await abrir(); } });
}
async function esqueci() {
  if (!(await confirmar({ titulo: 'Esqueceu o PIN?', texto: 'O PIN não pode ser recuperado. Dá para apagar os dados deste aparelho e conectar de novo com um convite. A planilha não muda, mas o que ainda não tiver sido enviado se perde.', sim: 'Apagar e conectar', perigo: true }))) return;
  esquecer(true); comecar();
}
async function abrir() {
  await carregar(); usado = Date.now();
  if (E.cfg && convite) { const c = convite; convite = ''; if (await confirmar({ titulo: 'Usar o convite?', texto: 'Este aparelho já está conectado. Se continuar, ele sai da planilha atual e entra na do convite.', sim: 'Trocar', nao: 'Ficar como está', perigo: true })) { esquecer(true); convite = c; } }
  if (!E.cfg) return entrada();
  const quer = atalho(); modo = 'app'; moldura(); rota = lerRota(); ultima = ''; desenhar(); TELAS[rota.nome].entrar?.(); abrirAtalho(quer); sincronizar();
}
function entrada() {
  modo = 'entrada'; document.title = 'Finanças'; const c = convite, motivo = motivoSaida; convite = ''; motivoSaida = '';
  acoesEntrada = telaConectar(raiz, { convite: c, motivo, pronto: async () => {
    await abrir(); if (E.cfg && !cofre.temPin() && await confirmar({ titulo: 'Proteger com um PIN?', texto: 'São 6 números para abrir o app. Com ele, os dados guardados neste aparelho ficam cifrados.', sim: 'Criar PIN', nao: 'Agora não' })) comuns.criarPin();
  } });
}
let usado = Date.now(), saiu = 0;
const vencido = () => modo === 'app' && cofre.situacao() === 'aberto' && Date.now() - usado > cofre.minutos() * 60000;
function bloquear() { trancar(); comecar(); }
['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((e) => addEventListener(e, () => { usado = Date.now(); }, { passive: true, capture: true }));
setInterval(() => { if (vencido()) bloquear(); }, 10000);
setInterval(() => { if (modo === 'app' && !document.hidden && !temFolha() && navigator.onLine) sincronizar(); }, 5 * 60000);
addEventListener('online', () => { if (modo === 'app') sincronizar(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saiu = Date.now(); if (cofre.temPin()) doc.classList.add('coberto'); return; } // esconde os valores na tela de apps abertos
  if (vencido()) bloquear();
  doc.classList.remove('coberto');
  if (modo === 'app' && Date.now() - Math.max(E.sinc.quando, saiu ? 0 : Date.now()) > 45000) sincronizar();
  if (saiu && Date.now() - saiu > 3600000) navigator.serviceWorker?.getRegistration?.().then((r) => r?.update()).catch(() => {});
});

/* ------------------------------------------------------- teclado do celular */
const vv = window.visualViewport;
if (vv) { const ajusta = () => { doc.style.setProperty('--vv', vv.height + 'px'); doc.style.setProperty('--teclado', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'); }; vv.addEventListener('resize', ajusta); vv.addEventListener('scroll', ajusta); ajusta(); }

/* ------------------------------------------------- funcionar sem internet */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
  const tinha = !!navigator.serviceWorker.controller; let trocou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && !trocou) { trocou = true; location.reload(); } });
  navigator.serviceWorker.register(urlScript('sw.js')).then((r) => {
    const olha = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { novaVersao = w; if (modo === 'app') faixas(); } });
    if (r.waiting && navigator.serviceWorker.controller) { novaVersao = r.waiting; if (modo === 'app') faixas(); }
    r.addEventListener('updatefound', () => olha(r.installing));
  }).catch(() => {});
}

/* ----------------------------------------------------------------- início */
aparencia(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aparencia);
if (window.top !== window.self) raiz.textContent = 'Abra o app direto no navegador.'; // outra página não pode embutir o app
else { pegarConvite(); comecar(); }
