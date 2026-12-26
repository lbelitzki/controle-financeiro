// Servidor Pluggy de mentira, no formato da documentação oficial (auth, items, accounts, bills e v2/transactions).
export function criarPluggy() {
  const p = {
    id: '11111111-1111-4111-8111-111111111111', secret: 'pluggy_sk_segredo_de_teste_123', chaves: 0, porPagina: 500, pedidos: [], falhas: {},
    itens: { 'aaaaaaaa-0000-4000-8000-000000000001': { status: 'UPDATED', connector: { name: 'MeuPluggy' }, lastUpdatedAt: '2026-12-25T09:00:00Z' } },
    contas: { 'aaaaaaaa-0000-4000-8000-000000000001': [
      { id: 'pc-azul', type: 'BANK', subtype: 'CHECKING_ACCOUNT', name: 'Conta', number: '0001/12345-6', balance: 1234.56, bankData: { transferNumber: '748/0001/12345-6' } },
      { id: 'pc-verde', type: 'BANK', subtype: 'CHECKING_ACCOUNT', name: 'Conta', number: '9876-5', balance: 500, bankData: { transferNumber: '260/0001/98765' } },
      { id: 'pc-cartao', type: 'CREDIT', subtype: 'CREDIT_CARD', name: 'Cartão', number: '4321', balance: 900, creditData: { creditLimit: 5000, availableCreditLimit: 4100 } }] },
    txs: { 'pc-azul': [], 'pc-verde': [], 'pc-cartao': [] }, faturas: { 'pc-cartao': [] }
  };
  p.responder = ({ metodo, url, corpo, chave }) => {
    const u = new URL(url); p.pedidos.push(metodo + ' ' + u.pathname + u.search);
    if (u.pathname === '/auth') {
      if (p.falhas.auth) return { codigo: 401, corpo: { codeDescription: p.falhas.auth } };
      if (metodo !== 'post' || corpo.clientId !== p.id || corpo.clientSecret !== p.secret) return { codigo: 401, corpo: { codeDescription: 'CLIENT_KEYS_UNAUTHORIZED' } };
      p.chaves++; return { corpo: { apiKey: 'chave' + p.chaves } };
    }
    if (chave !== 'chave' + p.chaves) return { codigo: 401, corpo: {} };
    const erro = Object.entries(p.falhas).find(([k]) => (u.pathname + u.search).includes(k));
    if (erro) return { codigo: erro[1], corpo: 'erro' };
    let m;
    if ((m = /^\/items\/(.+)$/.exec(u.pathname))) return p.itens[m[1]] ? { corpo: { id: m[1], ...p.itens[m[1]] } } : { codigo: 404, corpo: {} };
    if (u.pathname === '/accounts') return { corpo: { results: p.contas[u.searchParams.get('itemId')] || [] } };
    if (u.pathname === '/bills') return { corpo: { results: p.faturas[u.searchParams.get('accountId')] || [] } };
    if (u.pathname === '/v2/transactions') {
      const c = u.searchParams.get('accountId'), de = u.searchParams.get('dateFrom'), i = +(u.searchParams.get('after') || 0);
      const l = (p.txs[c] || []).filter((t) => t.date.slice(0, 10) >= de), pag = l.slice(i, i + p.porPagina), prox = i + p.porPagina;
      return { corpo: { results: pag, next: prox < l.length ? `?accountId=${c}&dateFrom=${de}&after=${prox}` : null } };
    }
    return { codigo: 404, corpo: { message: 'rota antiga ou desconhecida: ' + u.pathname } };
  };
  let n = 0;
  p.tx = (conta, date, description, valor, extra = {}) => {
    const cartao = conta === 'pc-cartao', t = { id: `tx-${++n}`, accountId: conta, description, amount: cartao ? valor : -valor, currencyCode: 'BRL', date: date.length === 10 ? date + 'T15:00:00.000Z' : date, type: valor > 0 ? 'DEBIT' : 'CREDIT', status: 'POSTED', category: null, ...extra };
    p.txs[conta].push(t); return t;
  };
  return p;
}
