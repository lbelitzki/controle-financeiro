// Antes de abrir o app: teclado do PIN e tela para conectar o aparelho.
import { html, pintar } from '../util.js';
import { icone } from '../icones.js';
import * as cofre from '../cofre.js';
import { lerCodigo } from '../api.js';
import { conectar, nomeDoAparelho } from '../estado.js';
import { ouvir, aviso, falha, campo, texto } from '../ui.js';

/* ------------------------------------------------------------ teclado PIN */
let atual = null; // só um teclado por vez
// pronto(pin): resolve = fecha; erro = mostra a mensagem e deixa tentar de novo.
export function pedirPin({ titulo, texto: sub = '', pronto, cancelar, bio, rodape = '', acoes: extras = {} }) {
  atual?.();
  const el = document.createElement('div'); el.className = 'tela-pin'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', titulo);
  let pin = '', msg = '', ocupado = false, relogio = 0;
  const esperando = () => cofre.espera() > 0 && !cancelar;
  const fechar = () => { clearInterval(relogio); document.removeEventListener('keydown', tecla, true); el.remove(); if (atual === fechar) atual = null; };
  const desenhar = () => {
    const s = Math.ceil(cofre.espera() / 1000), aviso2 = esperando() ? `Muitas tentativas. Espere ${s > 90 ? Math.ceil(s / 60) + ' minutos' : s + ' segundos'}.` : msg;
    pintar(el, html`<div class="pin-caixa"><span class="marca">${icone('cadeado')}</span><h1>${titulo}</h1><p class="pin-sub ${aviso2 ? 't-ruim' : ''}" role="status">${aviso2 || sub}</p>
      <div class="pin-pontos ${msg && !pin ? 'tremer' : ''} ${ocupado ? 'ocupado' : ''}" aria-label="${pin.length} de 6 números">${[0, 1, 2, 3, 4, 5].map((i) => html`<i class="${i < pin.length ? 'on' : ''}"></i>`)}</div>
      <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => html`<button type="button" data-a="n" data-id="${n}">${n}</button>`)}${bio ? html`<button type="button" class="leve" data-a="bio" aria-label="Usar rosto ou digital">${icone('rosto')}</button>` : cancelar ? html`<button type="button" class="leve texto-btn" data-a="cancelar">Cancelar</button>` : html`<span></span>`}<button type="button" data-a="n" data-id="0">0</button><button type="button" class="leve" data-a="apaga" aria-label="Apagar">${icone('apagar')}</button></div>${rodape}</div>`);
  };
  const usarBio = async (sozinho) => { if (ocupado) return; ocupado = true; msg = ''; desenhar(); try { await cofre.abrirBio(); await pronto(null); fechar(); } catch { ocupado = false; msg = sozinho ? '' : 'Não reconheci. Use o PIN.'; if (el.isConnected) desenhar(); } };
  const numero = async (n) => {
    if (ocupado || esperando() || pin.length > 5) return; pin += n; msg = ''; desenhar(); if (pin.length < 6) return;
    ocupado = true; desenhar();
    try { await pronto(pin); fechar(); } catch (e) { ocupado = false; pin = ''; msg = { errado: 'PIN errado', espere: 'Muitas tentativas' }[e.message] || e.message; if (el.isConnected) desenhar(); vigiar(); }
  };
  const vigiar = () => { clearInterval(relogio); if (esperando()) relogio = setInterval(() => { desenhar(); if (!esperando()) { clearInterval(relogio); msg = ''; desenhar(); } }, 1000); };
  const tecla = (ev) => { if (document.querySelector('dialog[open]')) return; if (/^\d$/.test(ev.key)) numero(ev.key); else if (ev.key === 'Backspace') { pin = pin.slice(0, -1); desenhar(); } else if (ev.key === 'Escape' && cancelar) fechar(); else return; ev.preventDefault(); ev.stopPropagation(); };
  const acoes = { n: (b) => numero(b.dataset.id), apaga: () => { if (!ocupado) { pin = pin.slice(0, -1); desenhar(); } }, cancelar: fechar, bio: () => usarBio(), ...extras };
  ouvir(el, (nome) => acoes[nome]); document.addEventListener('keydown', tecla, true); atual = fechar;
  document.body.append(el); desenhar(); vigiar(); if (bio) usarBio(true);
  return { el, fechar };
}
export const fecharPin = () => atual?.();

/* --------------------------------------------------------------- conectar */
// `convite` = código que veio no endereço (#c=…). Nada é feito sem a pessoa confirmar.
export function telaConectar(raiz, { convite = '', motivo = '', pronto }) {
  const F = { codigo: convite, nome: nomeDoAparelho() }; let ocupado = false;
  const desenhar = () => pintar(raiz, html`<main class="entrada"><div class="entrada-caixa"><span class="marca">${icone('grafico')}</span><h1>Finanças</h1><p class="entrada-sub">Seu dinheiro, suas contas e seus veículos num lugar só.</p>${motivo ? html`<div class="faixa">${icone('info')}<p>${motivo}</p></div>` : ''}
      <form class="cartao" data-enviar="conectar" novalidate>${convite ? html`<p class="texto"><b>Você abriu um convite.</b> Se foi você ou alguém da sua casa que gerou, conecte este aparelho.</p>` : html`<label class="campo"><span>Convite ou código do app</span><textarea id="f-codigo" rows="3" class="codigo" data-i="campo" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Cole aqui">${F.codigo}</textarea></label>`}
        ${campo('Nome deste aparelho', texto('f-nome', F.nome, { max: 40 }), 'Aparece na lista de aparelhos e no histórico')}<button type="submit" class="btn largo" ${ocupado ? html`disabled` : ''}>${ocupado ? 'Conectando…' : 'Conectar'}</button></form>
      <details class="mais-campos"><summary>Onde consigo o código?</summary><p class="texto"><b>Com outro aparelho já conectado:</b> Mais › Segurança › Conectar outro aparelho.</p><p class="texto"><b>Se for o primeiro:</b> na planilha, menu Finanças › Mostrar código para conectar o app.</p></details></div></main>`);
  const acoes = { campo: (el) => { F[el.id.slice(2)] = el.value; }, conectar: async () => {
    if (ocupado) return; let cod; try { cod = lerCodigo(F.codigo); } catch { return aviso(F.codigo.trim() ? 'Código incompleto ou inválido. Copie de novo, inteiro.' : 'Cole o convite ou o código', { erro: true }); }
    ocupado = true; desenhar();
    try { await conectar(cod, F.nome.trim() || nomeDoAparelho()); await pronto(); }
    catch (e) { ocupado = false; if (convite && e.tipo !== 'rede') { convite = ''; F.codigo = ''; } desenhar(); falha(e.tipo === 'acesso' ? new Error('A planilha não reconheceu este código. Gere outro.') : e); }
  } };
  desenhar(); return acoes;
}
