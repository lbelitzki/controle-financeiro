// Guarda o app no aparelho para abrir na hora e sem internet.
// A cada publicação, mude VERSAO: é o que faz os aparelhos oferecerem a atualização.
const VERSAO = '2.0.0';
const CACHE = 'financas2-' + VERSAO;
const ARQUIVOS = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  ...['util', 'api', 'cofre', 'estado', 'fila', 'regras', 'resumo', 'novos', 'importar', 'veiculos', 'graficos', 'icones', 'ui', 'app'].map((n) => `js/${n}.js`),
  ...['pecas_lancar', 'pecas_veiculos', 'lancar', 'inicio', 'extrato', 'faturas', 'compromissos', 'painel', 'veiculos', 'bancos', 'ajustes', 'entrada'].map((n) => `js/telas/${n}.js`)];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' }))); // um arquivo que falhe cancela tudo: nunca fica versão pela metade
    if ((await caches.keys()).some((k) => k.startsWith('financas-v'))) await self.skipWaiting(); // vindo da versão 1, troca direto
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter((k) => /^financas/.test(k) && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'trocar') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return; // a planilha passa direto e nunca é guardada
  e.respondWith((async () => {
    const guardado = await caches.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { cacheName: CACHE, ignoreSearch: true });
    return guardado || fetch(e.request);
  })());
});
