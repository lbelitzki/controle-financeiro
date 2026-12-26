// Regras dos veículos: hodômetro, consumo, custo por km, postos e revisões. Só contas, sem tela.
import { hoje, mesAtual, somaMes, somaDias, somaMesData, diasEntre, norm, arred } from './util.js';
import { ativo } from './regras.js';

export const TIPOS = {
  abastecimento: { nome: 'Abastecimento', icone: 'bomba', cor: '#1489B8' }, oleo: { nome: 'Troca de óleo', icone: 'gota', cor: '#8A6A12' },
  manutencao: { nome: 'Manutenção', icone: 'chave', cor: '#2686EA' }, pneu: { nome: 'Pneus', icone: 'pneu', cor: '#4B5563' },
  lavagem: { nome: 'Lavagem', icone: 'brilho', cor: '#0E8A8A' }, documento: { nome: 'IPVA e documentos', icone: 'papel', cor: '#7A56B3' },
  seguro: { nome: 'Seguro', icone: 'escudo', cor: '#0D5B7D' }, multa: { nome: 'Multa', icone: 'alerta', cor: '#B83A3A' },
  pedagio: { nome: 'Pedágio e estacionamento', icone: 'cancela', cor: '#6B7280' }, acessorio: { nome: 'Acessórios', icone: 'capacete', cor: '#A8457E' },
  outro: { nome: 'Outros', icone: 'ponto', cor: '#7A8B96' }
};
export const COMBUSTIVEIS = ['Gasolina comum', 'Gasolina aditivada', 'Gasolina premium', 'Etanol', 'Diesel S10', 'Diesel comum', 'GNV', 'Elétrico'];
export const BANDEIRAS = ['Shell', 'Ipiranga', 'Petrobras', 'Ale', 'Rodoil', 'SIM', 'Potencial', 'Stop', 'Delta', 'Sem bandeira'];
const PISTAS = [[/shell/, 'Shell'], [/ipiranga/, 'Ipiranga'], [/petrobras|\bbr mania|vibra\b/, 'Petrobras'], [/\bale\b/, 'Ale'], [/rodoil/, 'Rodoil'], [/\bsim\b/, 'SIM'], [/potencial/, 'Potencial'], [/\bstop\b/, 'Stop'], [/\bdelta\b/, 'Delta']];
export const familia = (c) => { const n = norm(c); return /etanol|alcool/.test(n) ? 'Etanol' : /gasolina/.test(n) ? 'Gasolina' : /diesel/.test(n) ? 'Diesel' : /gnv/.test(n) ? 'GNV' : /eletric/.test(n) ? 'Elétrico' : ''; };
export const unidade = (c) => (familia(c) === 'GNV' ? 'm³' : familia(c) === 'Elétrico' ? 'kWh' : 'L');

const COMUNS = ['Óleo do motor', 'Filtro de óleo', 'Filtro de ar', 'Velas', 'Fluido de freio', 'Pastilhas de freio', 'Bateria', 'Líquido de arrefecimento'];
export const SERVICOS = {
  carro: [...COMUNS, 'Filtro de combustível', 'Filtro de cabine', 'Discos de freio', 'Correia dentada', 'Óleo do câmbio', 'Pneus', 'Rodízio de pneus', 'Alinhamento e balanceamento', 'Suspensão', 'Embreagem', 'Ar-condicionado', 'Palhetas', 'Lâmpadas', 'Revisão geral'],
  moto: [...COMUNS, 'Relação (corrente, coroa e pinhão)', 'Lubrificação da corrente', 'Pneu dianteiro', 'Pneu traseiro', 'Regulagem de válvulas', 'Suspensão', 'Rolamentos', 'Cabos', 'Embreagem', 'Lâmpadas', 'Revisão geral']
};
SERVICOS.outro = SERVICOS.carro;
// Intervalos comuns [km, meses], só como ponto de partida: o manual do veículo é que manda.
export const PLANO_PADRAO = {
  carro: { 'Óleo do motor': [10000, 12], 'Filtro de óleo': [10000, 12], 'Filtro de ar': [20000, 12], 'Filtro de cabine': [15000, 12], 'Alinhamento e balanceamento': [10000, 0], 'Rodízio de pneus': [10000, 0], 'Pastilhas de freio': [30000, 0], 'Fluido de freio': [0, 24], 'Velas': [40000, 0], 'Correia dentada': [60000, 48], 'Líquido de arrefecimento': [0, 24], 'Bateria': [0, 36] },
  moto: { 'Óleo do motor': [5000, 6], 'Filtro de óleo': [10000, 12], 'Lubrificação da corrente': [500, 0], 'Relação (corrente, coroa e pinhão)': [20000, 0], 'Filtro de ar': [12000, 12], 'Pastilhas de freio': [15000, 0], 'Fluido de freio': [0, 24], 'Pneu traseiro': [12000, 0], 'Pneu dianteiro': [18000, 0], 'Velas': [12000, 0], 'Regulagem de válvulas': [24000, 0], 'Bateria': [0, 36] }
};
PLANO_PADRAO.outro = PLANO_PADRAO.carro;

export const veiculosAtivos = (B) => B.veiculos.filter(ativo);
export const veiculo = (B, id) => B.veiculos.find((v) => v.id === id);
export const registrosDo = (B, id) => B.registros.filter((r) => r.veiculo === id).sort((a, b) => a.data.localeCompare(b.data) || a.km - b.km || String(a.criado_em || '').localeCompare(String(b.criado_em || '')));

/* ------------------------------------------------------------- hodômetro */
export function odometro(B, v) {
  const rs = registrosDo(B, v.id).filter((r) => r.km > 0);
  const u = rs.reduce((m, r) => (!m || r.km > m.km ? r : m), null), km = Math.max(u?.km || 0, v.km_inicial || 0), data = u ? u.data : '';
  const rec = rs.filter((r) => r.data >= somaDias(hoje(), -200)), a = rec[0], b = rec.at(-1), dias = a ? diasEntre(a.data, b.data) : 0;
  const ritmo = dias >= 14 && b.km > a.km ? (b.km - a.km) / dias : 0; // km por dia
  return { km, data, ritmo, estimado: data && ritmo ? Math.round(km + ritmo * Math.min(90, Math.max(0, diasEntre(data, hoje())))) : km };
}

/* --------------------------------------------------------------- consumo */
// De tanque cheio a tanque cheio: km rodados ÷ litros que entraram depois do primeiro.
// O combustível gasto nesse trecho é o que já estava no tanque, por isso vale o do abastecimento anterior.
export function tanques(B, id) {
  const abs = registrosDo(B, id).filter((r) => r.tipo === 'abastecimento' && r.km > 0 && r.litros > 0).sort((a, b) => a.km - b.km || a.data.localeCompare(b.data));
  const saida = []; let ini = null, litros = 0, meio = [];
  for (const r of abs) {
    if (ini) litros += r.litros;
    if (r.tanque_cheio !== 'sim') { if (ini) meio.push(r); continue; }
    if (ini && r.km > ini.km) saida.push({ de: ini, ate: r, data: r.data, km: r.km - ini.km, litros, kml: (r.km - ini.km) / litros, combustivel: ini.combustivel, bandeira: ini.bandeira, local: ini.local, misto: meio.some((m) => familia(m.combustivel) !== familia(ini.combustivel)) });
    ini = r; litros = 0; meio = [];
  }
  // Um abastecimento esquecido estraga a conta daquele trecho: o que foge demais do normal não entra na média.
  const ord = saida.map((t) => t.kml).sort((a, b) => a - b), mediana = ord[Math.floor(ord.length / 2)] || 0;
  saida.forEach((t) => { t.fora = t.kml > 120 || t.kml < 1 || (ord.length >= 3 && (t.kml > mediana * 1.7 || t.kml < mediana * 0.45)); });
  return saida;
}
const mediaKml = (ts) => { const b = ts.filter((t) => !t.fora), l = b.reduce((s, t) => s + t.litros, 0); return l ? b.reduce((s, t) => s + t.km, 0) / l : 0; };

/* -------------------------------------------------------------- histórico */
const tipoDoGasto = (l) => { const n = norm(l.categoria + ' ' + l.descricao); return /combust/.test(n) ? 'abastecimento' : /pedagio|estaciona/.test(n) ? 'pedagio' : /seguro/.test(n) ? 'seguro' : /ipva|licenciamento|detran/.test(n) ? 'documento' : /multa/.test(n) ? 'multa' : /pneu/.test(n) ? 'pneu' : /lubrific|oleo/.test(n) ? 'oleo' : /lava/.test(n) ? 'lavagem' : /capacete|acessorio/.test(n) ? 'acessorio' : /veiculo/.test(n) ? 'manutencao' : 'outro'; };
// lançamentos já representados por um registro do veículo (numa compra parcelada, todas as parcelas)
function cobertos(B) {
  const s = new Set();
  B.registros.forEach((r) => { const l = r.lancamento && B.porId.get(r.lancamento); if (!l) return; s.add(l.id); if (l.grupo && l.repete !== 'mensal') B.grupos.get(l.grupo).forEach((x) => s.add(x.id)); });
  return s;
}
const mesmaCompra = (B, l) => l.grupo && l.parcelas > 1 && l.repete !== 'mensal' && B.conta.get(l.conta)?.tipo === 'cartao';
// Um item por acontecimento: registros com detalhes + gastos marcados com o veículo que ainda não têm detalhes.
export function historico(B, id) {
  const feitos = cobertos(B), vistos = new Set(), itens = [];
  registrosDo(B, id).forEach((r) => itens.push({ id: r.id, data: r.data, tipo: TIPOS[r.tipo] ? r.tipo : 'outro', km: r.km, valor: r.valor, r, l: B.porId.get(r.lancamento) || null }));
  B.lanc.forEach((l) => {
    if (l.veiculo !== id || l.tipo !== 'despesa' || feitos.has(l.id) || l.data > hoje()) return;
    let valor = l.valor;
    if (mesmaCompra(B, l)) { if (vistos.has(l.grupo)) return; vistos.add(l.grupo); valor = arred(B.grupos.get(l.grupo).reduce((s, x) => s + x.valor, 0)); }
    itens.push({ id: l.id, data: l.data, tipo: tipoDoGasto(l), km: 0, valor, r: null, l });
  });
  return itens.sort((a, b) => b.data.localeCompare(a.data) || b.km - a.km);
}
// Placa escrita na descrição do gasto, como nos pedágios com tag ("Pedágio ABC1D23 BR277").
export function placaEm(l) {
  const m = /(?:^|[^A-Z0-9])([A-Z]{3})-?(\d[A-Z0-9]\d{2})(?![A-Z0-9])/.exec(norm(l.descricao).toUpperCase()), p = m ? m[1] + m[2] : '';
  return /^(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)20\d\d$/.test(p) ? '' : p;
}
const soPlaca = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const daPlaca = (B, placa) => (placa ? B.lanc.filter((l) => l.tipo === 'despesa' && !l.veiculo && placaEm(l) === soPlaca(placa)) : []);
export const placasSoltas = (B) => { const tem = new Set(B.veiculos.map((v) => soPlaca(v.placa))); return [...new Set(B.lanc.filter((l) => l.tipo === 'despesa' && !l.veiculo).map(placaEm))].filter((p) => p && !tem.has(p)); };
// Marcar um gasto marca os iguais: mesma placa ou mesma descrição. Combustível fica de fora, porque o mesmo posto serve ao carro e à moto.
const marcaDe = (l) => placaEm(l) || (/combust/.test(norm(l.categoria)) ? '' : norm(l.descricao));
export const iguais = (ls, l) => { const k = marcaDe(l); return k ? ls.filter((x) => x.id !== l.id && marcaDe(x) === k) : []; };
export const pelaPlaca = (B, ls) => { const dono = new Map(B.veiculos.filter((v) => ativo(v) && v.placa).map((v) => [soPlaca(v.placa), v.id])); return Object.fromEntries(ls.map((l) => [l.id, dono.get(placaEm(l))]).filter((x) => x[1])); };

// Gastos com cara de veículo que ainda não dizem de qual (para organizar o histórico).
export function semVeiculo(B, meses = 12) {
  const de = somaMes(mesAtual(), -meses), feitos = cobertos(B), vistos = new Set();
  return B.lanc.filter((l) => {
    if (l.tipo !== 'despesa' || l.veiculo || !(l.valor > 0) || l.data > hoje() || l.data.slice(0, 7) < de || feitos.has(l.id)) return false;
    if (!/combust|^veiculo/.test(norm(l.categoria)) && !/pedagio|posto |auto posto|ipva|seguro auto|pneu/.test(norm(l.descricao)) && !placaEm(l)) return false;
    if (mesmaCompra(B, l)) { if (vistos.has(l.grupo)) return false; vistos.add(l.grupo); }
    return true;
  }).sort((a, b) => b.data.localeCompare(a.data));
}

/* ----------------------------------------------------------------- resumo */
const agrupar = (ls, chave) => { const m = new Map(); ls.forEach((x) => { const k = chave(x); if (k) m.set(k, [...(m.get(k) || []), x]); }); return [...m]; };
export function resumo(B, v) {
  const h = historico(B, v.id), ts = tanques(B, v.id), M = mesAtual(), de12 = somaDias(hoje(), -365), ano = h.filter((i) => i.data >= de12), soma = (ls) => ls.reduce((s, i) => s + i.valor, 0);
  const abs = h.filter((i) => i.tipo === 'abastecimento' && i.r?.litros > 0).map((i) => i.r), bons = ts.filter((t) => !t.fora);
  const comKm = registrosDo(B, v.id).filter((r) => r.km > 0 && r.data >= de12), kmAno = comKm.length > 1 ? Math.max(...comKm.map((r) => r.km)) - Math.min(...comKm.map((r) => r.km)) : 0;
  const noTrecho = kmAno ? ano.filter((i) => i.data > comKm[0].data) : [];
  const porTipo = agrupar(ano, (i) => i.tipo).map(([tipo, ls]) => ({ tipo, nome: TIPOS[tipo].nome, v: soma(ls), n: ls.length })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const preco = (ls) => { const l = ls.reduce((s, r) => s + r.litros, 0); return l ? ls.reduce((s, r) => s + r.valor, 0) / l : 0; };
  const quadro = (campo) => agrupar(abs, (r) => r[campo]).map(([nome, ls]) => { const t = ts.filter((x) => x[campo] === nome && !x.misto); return { nome, n: ls.length, litros: ls.reduce((s, r) => s + r.litros, 0), valor: ls.reduce((s, r) => s + r.valor, 0), preco: preco(ls), kml: mediaKml(t), tanques: t.filter((x) => !x.fora).length }; }).map((x) => ({ ...x, custoKm: x.kml ? x.preco / x.kml : 0 })).sort((a, b) => b.n - a.n);
  return {
    historico: h, tanques: ts, mes: soma(h.filter((i) => i.data.slice(0, 7) === M)), ano: soma(ano), porTipo, kmAno,
    kml: mediaKml(bons.slice(-6)), ultimoKml: bons.at(-1)?.kml || 0, ultimo: abs[0] || null, precoMedio: preco(abs.slice(0, 5)),
    custoKm: kmAno > 100 ? soma(noTrecho) / kmAno : 0, combustivelKm: kmAno > 100 ? soma(noTrecho.filter((i) => i.tipo === 'abastecimento')) / kmAno : 0,
    porBandeira: quadro('bandeira'), porCombustivel: quadro('combustivel'), porPosto: quadro('local'),
    semDetalhe: h.filter((i) => !i.r && i.tipo === 'abastecimento')
  };
}
export const gastoPorMes = (B, id, meses) => { const h = historico(B, id); return meses.map((ym) => { const ls = h.filter((i) => i.data.slice(0, 7) === ym), c = ls.filter((i) => i.tipo === 'abastecimento').reduce((s, i) => s + i.valor, 0); return { ym, combustivel: c, resto: ls.reduce((s, i) => s + i.valor, 0) - c }; }); };

/* ------------------------------------------------------- etanol ou gasolina */
export function proporcaoEtanol(B, v) {
  const por = (f) => mediaKml(tanques(B, v.id).filter((t) => familia(t.combustivel) === f && !t.misto)), e = por('Etanol'), g = por('Gasolina');
  return e && g && e / g > 0.5 && e / g < 0.95 ? { valor: e / g, minha: true } : { valor: 0.7, minha: false };
}

/* ----------------------------------------------------------------- postos */
export function postos(B) {
  const m = new Map();
  [...B.registros].sort((a, b) => a.data.localeCompare(b.data)).forEach((r) => { if (r.tipo === 'abastecimento' && r.local) { const k = norm(r.local), x = m.get(k) || { nome: r.local, n: 0 }; m.set(k, { ...x, nome: r.local, bandeira: r.bandeira || x.bandeira || '', combustivel: r.combustivel, preco: r.preco_litro, data: r.data, n: x.n + 1 }); } });
  B.lanc.forEach((l) => { if (/combust/.test(norm(l.categoria)) && l.descricao && !/^combust|^ajuste/.test(norm(l.descricao))) { const k = norm(l.descricao); if (!m.has(k)) m.set(k, { nome: l.descricao, bandeira: bandeiraPeloNome(l.descricao), n: 0, data: l.data }); } });
  return [...m.values()].sort((a, b) => b.n - a.n || String(b.data).localeCompare(String(a.data)));
}
export const bandeiraPeloNome = (nome) => PISTAS.find(([re]) => re.test(norm(nome)))?.[1] || '';
export function bandeiras(B) { const n = {}; B.registros.forEach((r) => { if (r.bandeira) n[r.bandeira] = (n[r.bandeira] || 0) + 1; }); return [...new Set([...Object.keys(n).sort((a, b) => n[b] - n[a]), ...BANDEIRAS])]; }
// Litros, preço e total: com dois, sai o terceiro. `mexeu` diz a ordem em que foram digitados (o mais antigo é recalculado).
export function completarLitros({ litros, preco, total }, mexeu = []) {
  const tem = { litros: litros > 0, preco: preco > 0, total: total > 0 }, n = Object.values(tem).filter(Boolean).length;
  if (n < 2) return { litros, preco, total, calculado: '' };
  const falta = n === 2 ? ['litros', 'preco', 'total'].find((k) => !tem[k]) : ['litros', 'preco', 'total'].find((k) => !mexeu.slice(-2).includes(k)) || 'total';
  const r3 = (x) => Math.round(x * 1000) / 1000;
  return { litros: falta === 'litros' ? r3(total / preco) : litros, preco: falta === 'preco' ? r3(total / litros) : preco, total: falta === 'total' ? arred(litros * preco) : total, calculado: falta };
}

/* --------------------------------------------------------------- revisões */
const partes = (s) => String(s || '').split(',').map(norm).filter(Boolean);
export function revisoes(B, v) {
  const od = odometro(B, v), rs = registrosDo(B, v.id), feitas = new Set();
  const montar = (p, base) => {
    const limKm = p.cada_km && base.km ? base.km + p.cada_km : 0, limData = p.cada_meses && base.data ? somaMesData(base.data, p.cada_meses) : '';
    return situar({ ...p, feito: base, limKm, limData, uso: Math.max(limKm ? (od.estimado - base.km) / p.cada_km : 0, limData ? diasEntre(base.data, hoje()) / Math.max(1, diasEntre(base.data, limData)) : 0) });
  };
  const situar = (x) => {
    const faltaKm = x.limKm ? x.limKm - od.estimado : null, faltaDias = x.limData ? diasEntre(hoje(), x.limData) : null, folga = Math.min(1000, Math.max(150, (x.cada_km || 5000) * 0.1));
    const situacao = !x.limKm && !x.limData ? 'sem_base' : (faltaKm !== null && faltaKm <= 0) || (faltaDias !== null && faltaDias <= 0) ? 'vencida' : (faltaKm !== null && faltaKm <= folga) || (faltaDias !== null && faltaDias <= 20) ? 'perto' : 'ok';
    const porKm = faltaKm > 0 && od.ritmo ? somaDias(hoje(), Math.min(3000, Math.round(faltaKm / od.ritmo))) : '';
    return { ...x, faltaKm, faltaDias, situacao, previsao: [porKm, x.limData].filter(Boolean).sort()[0] || '' };
  };
  const lista = B.revisoes.filter((p) => p.veiculo === v.id && ativo(p)).map((p) => {
    const n = norm(p.nome), r = rs.filter((x) => partes(x.servicos).includes(n) || norm(x.descricao) === n || (x.tipo === 'oleo' && n === 'oleo do motor')).at(-1);
    feitas.add(n);
    return montar(p, { km: Math.max(p.base_km || 0, r?.km || 0), data: [p.base_data, r?.data || ''].sort().at(-1), registro: r || null });
  });
  // lembrete avulso ("próxima com 45.000 km") de um serviço que não está no plano: vale o do registro mais novo
  [...rs].reverse().forEach((r) => {
    const nomes = partes(r.servicos).length ? partes(r.servicos) : [norm(r.descricao || TIPOS[r.tipo]?.nome)], novos = nomes.filter((n) => !feitas.has(n));
    if (r.tipo === 'abastecimento' || !novos.length) return;
    novos.forEach((n) => feitas.add(n));
    if (r.proxima_km || r.proxima_data) lista.push(situar({ id: '', nome: r.servicos || r.descricao || TIPOS[r.tipo].nome, cada_km: r.proxima_km && r.km ? r.proxima_km - r.km : 0, avulso: r, feito: { km: r.km, data: r.data, registro: r }, limKm: r.proxima_km || 0, limData: r.proxima_data || '', uso: Math.max(r.proxima_km > r.km && r.km ? (od.estimado - r.km) / (r.proxima_km - r.km) : 0, r.proxima_data > r.data ? diasEntre(r.data, hoje()) / diasEntre(r.data, r.proxima_data) : 0) }));
  });
  const peso = { vencida: 0, perto: 1, sem_base: 3, ok: 2 };
  return lista.sort((a, b) => peso[a.situacao] - peso[b.situacao] || b.uso - a.uso);
}
export const alertasVeiculos = (B) => veiculosAtivos(B).flatMap((v) => revisoes(B, v).filter((r) => r.situacao === 'vencida' || r.situacao === 'perto').map((r) => ({ v, r })));

/* --------------------------------------------------------------- exportar */
export function csv(B, v) {
  const n = (x) => (x ? String(x).replace('.', ',') : ''), t = (x) => { const s = String(x ?? ''); return '"' + (/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
  const cab = ['data', 'tipo', 'km', 'valor', 'descricao', 'servicos', 'local', 'bandeira', 'combustivel', 'litros', 'preco_litro', 'tanque_cheio', 'proxima_km', 'proxima_data', 'obs'];
  return '\ufeff' + [cab.join(';'), ...historico(B, v.id).reverse().map((i) => { const r = i.r || {}, l = i.l || {}; return [i.data, t(TIPOS[i.tipo].nome), n(i.km), n(i.valor), t(r.descricao || l.descricao), t(r.servicos), t(r.local), t(r.bandeira), t(r.combustivel), n(r.litros), n(r.preco_litro), r.tanque_cheio || '', n(r.proxima_km), r.proxima_data || '', t(r.obs || l.obs)].join(';'); })].join('\r\n');
}
