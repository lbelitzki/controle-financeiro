// App completo no computador, com planilha, bancos e família inventados. Nada sai daqui.
// deno run --allow-read --allow-net testes/servidor.js [porta] [vazio|antiga]
//   vazio: planilha sem nenhum lançamento · antiga: planilha que ainda não recebeu a versão 2 do Code.gs
//   /recomecar volta aos dados do início · /nova finge que saiu outra versão do app
import { montarExemplo, T } from './dados_falsos.js';
import { criarGoogle, planilhaAntiga } from './google_falso.js';

const RAIZ = new URL('../', import.meta.url), CODIGO = Deno.readTextFileSync(new URL('apps-script/Code.gs', RAIZ)), porta = +(Deno.args.find((a) => /^\d+$/.test(a)) || 8766), modo = Deno.args.find((a) => /^[a-z]+$/.test(a)) || '';
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png', webmanifest: 'application/manifest+json' };
let g; const comecar = () => { if (modo === 'vazio') { g = criarGoogle({ agora: Date.now() }); planilhaAntiga(g); g.rodar(CODIGO, 'preparar'); } else ({ g } = montarExemplo(CODIGO)); };
comecar(); let nova = false;
// Como a versão 1 respondia: só leitura e sem as abas novas.
const comoAntes = (c) => { if (c.acao !== 'ler') return { ok: false, erro: 'Ação desconhecida: ' + c.acao }; const r = g.post(CODIGO, { token: c.token, acao: 'ler' }); return r.ok ? { ok: true, dados: { contas: r.dados.contas, categorias: r.dados.categorias, lancamentos: r.dados.lancamentos } } : r; };
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
Deno.serve({ port: porta, hostname: '127.0.0.1', onListen: () => console.log(`Abra http://localhost:${porta}/#c=${btoa(JSON.stringify({ u: `http://localhost:${porta}/exec`, t: T })).replace(/=+$/, '')}`) }, async (req) => {
  const u = new URL(req.url);
  if (u.pathname === '/exec') {
    if (req.method !== 'POST') return Response.json({ ok: false, erro: 'Atualize o app', api: 3 });
    g.agora = Date.now(); await espera(350); const corpo = JSON.parse(await req.text()); return new Response(JSON.stringify(modo === 'antiga' ? comoAntes(corpo) : g.post(CODIGO, corpo)), { headers: { 'content-type': 'application/json' } });
  }
  if (u.pathname === '/recomecar') { comecar(); return new Response('Dados inventados de novo.'); }
  if (u.pathname === '/nova') { nova = true; return new Response('Nova versão no ar.'); }
  const nome = decodeURIComponent(u.pathname).slice(1) || 'index.html', ext = nome.split('.').at(-1);
  if (!/^(index\.html|styles\.css|sw\.js|manifest\.webmanifest|(js|icons)\/[\w\-/]+\.(js|png))$/.test(nome)) return new Response('Não existe', { status: 404 }); // só os arquivos do app
  try { let arq = await Deno.readFile(new URL(nome, RAIZ)); if (nova && /^(sw|js\/estado)\.js$/.test(nome)) arq = new TextDecoder().decode(arq).replace(/VERSAO = '[\d.]+'/, "VERSAO = '9.9.9'"); return new Response(arq, { headers: { 'content-type': TIPOS[ext], 'cache-control': 'no-store' } }); } catch { return new Response('Não existe', { status: 404 }); }
});
