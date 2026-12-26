// O que você faz no app vale na hora na tela e entra numa fila até a planilha confirmar.
// Aqui ficam só as contas: aplicar(dados, operações) devolve os dados como vão ficar.

const SALVA = { salvar: 'lancamentos', salvarContas: 'contas', salvarVeiculos: 'veiculos', salvarRegistros: 'registros', salvarRevisoes: 'revisoes', salvarBancos: 'bancos', resolverNovos: 'novos', salvarRegras: 'regras' };
const TIRA = { excluir: 'lancamentos', excluirVeiculos: 'veiculos', excluirRegistros: 'registros', excluirRevisoes: 'revisoes', excluirRegras: 'regras' };
const SO_ALTERA = ['bancos', 'novos'];

export function aplicar(dados, ops) {
  if (!ops.length) return dados;
  const d = { ...dados }, minhas = new Set();
  const lista = (n) => { if (!minhas.has(n)) { d[n] = (d[n] || []).slice(); minhas.add(n); } return d[n]; };
  const gravar = (nome, itens) => {
    const l = lista(nome), pos = new Map(l.map((o, i) => [String(o.id), i]));
    itens.forEach((it) => {
      const i = pos.get(String(it.id));
      if (i !== undefined) l[i] = { ...l[i], ...it };
      else if (!SO_ALTERA.includes(nome)) { pos.set(String(it.id), l.length); l.push({ criado_em: new Date().toISOString(), ...it }); }
    });
  };
  const tirar = (nome, serve) => { d[nome] = lista(nome).filter((o) => !serve(o)); };

  ops.forEach((op) => {
    if (op.acao === 'salvarBancos') op.itens.forEach((it) => { // igual à planilha: uma conexão por conta do app
      const b = lista('bancos').find((x) => x.id === it.id);
      if (!b || it.conta === undefined) return;
      if (it.conta !== (b.conta || '')) tirar('novos', (n) => n.origem === it.id && n.situacao !== 'lancado');
      if (it.conta) gravar('bancos', d.bancos.filter((x) => x.conta === it.conta && x.id !== it.id).map((x) => ({ id: x.id, conta: '', modo: '' })));
    });
    if (SALVA[op.acao]) return gravar(SALVA[op.acao], op.itens);
    if (TIRA[op.acao]) {
      const ids = new Set(op.ids.map(String));
      if (op.acao === 'excluirVeiculos') tirar('revisoes', (r) => ids.has(String(r.veiculo)));
      return tirar(TIRA[op.acao], (o) => ids.has(String(o.id)));
    }
    if (op.acao === 'salvarAjustes') { d.ajustes = { ...d.ajustes, ...op.itens }; return; }
    if (op.acao === 'removerCategoria') return tirar('categorias', (c) => c.nome === op.nome && c.tipo === op.tipo);
    if (op.acao === 'salvarCategoria') {
      const de = op.antes?.nome || op.item.nome, l = lista('categorias'), i = l.findIndex((c) => c.nome === de && c.tipo === op.item.tipo);
      if (i >= 0) l[i] = { ...l[i], ...op.item }; else l.push({ ...op.item });
      if (de === op.item.nome) return;
      const entrada = op.item.tipo === 'entrada', trocar = (nome, serve) => { d[nome] = lista(nome).map((o) => (o.categoria === de && serve(o) ? { ...o, categoria: op.item.nome } : o)); };
      trocar('lancamentos', (o) => (o.tipo === 'entrada' || o.tipo === 'plano') === entrada);
      trocar('novos', (o) => (o.tipo === 'entrada') === entrada);
      trocar('regras', (o) => (o.sentido === 'entrada') === entrada);
    }
  });
  return d;
}

// O contrário das operações, na ordem certa, para o "Desfazer". Calculado antes de aplicar.
export function inverso(dados, ops) {
  const acaoDe = (mapa, nome) => Object.keys(mapa).find((k) => mapa[k] === nome), volta = []; let d = dados;
  ops.forEach((op) => {
    const nome = SALVA[op.acao] || TIRA[op.acao], por = (o) => volta.unshift(o);
    if (SALVA[op.acao]) {
      const pos = new Map((d[nome] || []).map((o) => [String(o.id), o])), novos = [], antes = [];
      op.itens.forEach((it) => { const o = pos.get(String(it.id)); if (o) antes.push(Object.fromEntries(Object.keys(it).map((k) => [k, o[k] ?? '']))); else if (!SO_ALTERA.includes(nome)) novos.push(it.id); });
      if (antes.length) por({ acao: op.acao, itens: antes });
      if (novos.length && acaoDe(TIRA, nome)) por({ acao: acaoDe(TIRA, nome), ids: novos });
    } else if (TIRA[op.acao]) {
      const ids = new Set(op.ids.map(String)), eram = (d[nome] || []).filter((o) => ids.has(String(o.id))), planos = nome === 'veiculos' ? (d.revisoes || []).filter((r) => ids.has(String(r.veiculo))) : [];
      if (planos.length) por({ acao: 'salvarRevisoes', itens: planos });
      if (eram.length) por({ acao: acaoDe(SALVA, nome), itens: eram });
    } else if (op.acao === 'salvarAjustes') por({ acao: op.acao, itens: Object.fromEntries(Object.keys(op.itens).map((k) => [k, d.ajustes?.[k] ?? ''])) });
    else if (op.acao === 'salvarCategoria' || op.acao === 'removerCategoria') {
      const de = op.antes?.nome || op.item?.nome || op.nome, tipo = op.item?.tipo || op.tipo, c = (d.categorias || []).find((x) => x.nome === de && x.tipo === tipo);
      if (c) por({ acao: 'salvarCategoria', item: { limite: '', ...c }, ...(op.item && op.item.nome !== de ? { antes: { nome: op.item.nome } } : {}) });
      else if (op.item) por({ acao: 'removerCategoria', nome: op.item.nome, tipo });
    }
    d = aplicar(d, [op]);
  });
  // a planilha só aceita dar baixa num item do banco se o lançamento dele já existir: devolve os lançamentos antes
  if (volta.some((o) => o.acao === 'resolverNovos' && o.itens.some((i) => i.situacao === 'lancado'))) return [...volta.filter((o) => o.acao === 'salvar'), ...volta.filter((o) => o.acao !== 'salvar')];
  return volta;
}

// Só os campos que mudaram: assim um aparelho não desfaz o que o outro acabou de editar.
export function diferenca(antes, depois) {
  const vazio = (v) => v === undefined || v === null || v === '', o = { id: depois.id };
  Object.keys(depois).forEach((k) => { if (k !== 'id' && !(vazio(antes[k]) && vazio(depois[k])) && String(antes[k] ?? '') !== String(depois[k] ?? '')) o[k] = depois[k]; });
  return Object.keys(o).length > 1 ? o : null;
}
