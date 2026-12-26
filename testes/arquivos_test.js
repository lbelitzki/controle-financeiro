// O pacote que vai para o GitHub Pages está inteiro e fechado?
import { assert, assertEquals } from './afirmar.js';
const RAIZ = new URL('../', import.meta.url), ler = (a) => Deno.readTextFileSync(new URL(a, RAIZ));
const listar = (pasta) => [...Deno.readDirSync(new URL(pasta, RAIZ))].flatMap((e) => (e.isDirectory ? listar(pasta + e.name + '/') : pasta + e.name)).sort();
const JS = listar('js/').filter((a) => a.endsWith('.js'));

function exporta(arq, vistos = new Set()) {
  if (vistos.has(arq)) return new Set(); vistos.add(arq);
  const t = ler(arq), r = new Set(), junto = (m) => new URL(m, 'file:///' + arq).pathname.slice(1);
  for (const [, n] of t.matchAll(/^export (?:async )?(?:function\*?|class) ([\w$]+)/gm)) r.add(n);
  for (const [, resto] of t.matchAll(/^export (?:const|let) (.+)$/gm)) for (const [, n] of resto.matchAll(/(?:^|, )([\w$]+) = /g)) r.add(n);
  for (const [, ns] of t.matchAll(/^export \{([^}]+)\}/gm)) ns.split(',').forEach((n) => r.add(n.trim().split(/ as /).at(-1)));
  for (const [, m] of t.matchAll(/^export \* from '([^']+)'/gm)) exporta(junto(m), vistos).forEach((n) => r.add(n));
  return r;
}
Deno.test('tudo que um arquivo importa existe no outro', () => {
  const faltam = [];
  for (const arq of JS) for (const [, ns, m] of ler(arq).matchAll(/^(?:import|export) \{([^}]+)\} from '([^']+)'/gm)) {
    const alvo = new URL(m, 'file:///' + arq).pathname.slice(1); if (!JS.includes(alvo)) { faltam.push(`${arq}: ${m}`); continue; }
    const tem = exporta(alvo); ns.split(',').map((n) => n.trim().split(/ as /)[0]).filter(Boolean).forEach((n) => { if (!tem.has(n)) faltam.push(`${arq}: ${n} não existe em ${alvo}`); });
  }
  assertEquals(faltam, []);
});
Deno.test('o app guarda no aparelho todos os arquivos, e só os dele', () => {
  const sw = ler('sw.js'), lista = new Function(sw.slice(sw.indexOf('const VERSAO'), sw.indexOf('self.addEventListener')) + 'return ARQUIVOS;')();
  assertEquals(lista.filter((a) => a.startsWith('js/')).sort(), JS);
  lista.filter((a) => a !== './').forEach((a) => assert(Deno.statSync(new URL(a, RAIZ)).isFile, a));
});
Deno.test('a versão é a mesma nos dois lugares', () => {
  const v = (a) => /VERSAO = '([\d.]+)'/.exec(ler(a))[1]; assertEquals(v('sw.js'), v('js/estado.js'));
});
Deno.test('nada vem de fora e nada escapa das travas da página', () => {
  const h = ler('index.html'); assert(!/(src|href)="https?:/.test(h)); assert(!/ on\w+="/.test(h)); assert(!/<script(?![^>]*src=)/.test(h));
  assert(/default-src 'none'/.test(h) && /require-trusted-types-for 'script'/.test(h) && !/unsafe-eval|script-src[^;]*unsafe-inline/.test(h));
  for (const a of JS) { const t = ler(a); if (a !== 'js/util.js') assert(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write|\beval\(|new Function/.test(t), a + ' monta HTML por fora do html`…`'); assert(!/ on(click|load|error|input|change)=/.test(t), a); }
});
