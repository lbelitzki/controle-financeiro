// Verificações mínimas (sem baixar nada da internet).
const txt = (v) => JSON.stringify(v);
export function assert(c, m = 'esperava verdadeiro') { if (!c) throw new Error(m); }
export function assertEquals(a, b, m = '') {
  const x = String(txt(a)), y = String(txt(b)); if (x === y) return;
  let i = 0; while (x[i] === y[i]) i++; const de = Math.max(0, i - 90), corta = (s) => (de ? '…' : '') + s.slice(de, i + 160); // só o pedaço em volta da primeira diferença
  throw new Error(`${m}\n  veio:     ${corta(x)}\n  esperado: ${corta(y)}`);
}
export function assertAlmostEquals(a, b, tol = 0.005, m = '') { if (!(Math.abs(a - b) <= tol)) throw new Error(`${m} veio ${a}, esperado ${b}`); }
