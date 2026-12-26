// O que importa hoje: avisos, semana, dinheiro que falta em cada conta. Só contas, sem tela.
import { hoje, mesAtual, somaMes, somaDias, diasEntre, brl, dataCurta, quando, plural, arred, soMes, num } from './util.js';
import * as R from './regras.js';
import * as V from './veiculos.js';
import { novosParaConferir } from './novos.js';

const diaADia = (l) => l.tipo === 'despesa' && !(l.parcelas > 1) && l.repete !== 'mensal' && !/^(financiamentos|pagamento de fatura)$/i.test(l.categoria);
// Compras pela data em que foram feitas (sem parcelas nem contas fixas).
export function semana(B) {
  const h = hoje(), dias = Array.from({ length: 7 }, (_, i) => ({ d: somaDias(h, i - 6), v: 0, ls: [] })), de8 = somaDias(h, -62), pos = new Map(dias.map((x) => [x.d, x])); let antes = 0, primeira = '';
  B.lanc.forEach((l) => {
    if (!diaADia(l) || l.data > h) return;
    const x = pos.get(l.data);
    if (x) { x.v += l.valor; x.ls.push(l); } else if (l.data >= de8) { antes += l.valor; if (!primeira || l.data < primeira) primeira = l.data; }
  });
  const semanas = primeira ? Math.max(1, (diasEntre(primeira, h) - 6) / 7) : 0;
  return { dias, total: arred(dias.reduce((s, x) => s + x.v, 0)), media: semanas >= 2 ? arred(antes / semanas) : 0 };
}

// Cada conta aguenta o que sai dela nos próximos dias? (sem contar entradas que ainda não caíram)
export function cobertura(B, dias = 20) {
  const itens = R.agenda(B, dias);
  return R.contasCorrentes(B).map((c) => {
    const meus = itens.filter((i) => (i.tipo === 'fatura' ? i.f.conta.conta_pagamento : i.l.conta) === c.id), saldo = R.saldoConta(B, c); let s = saldo, quebra = null;
    meus.forEach((i) => { s -= i.valor; if (s < -0.005 && !quebra) quebra = i; });
    return { c, saldo, sai: arred(saldo - s), falta: s < -0.005 ? arred(-s) : 0, quebra, itens: meus };
  });
}

export function melhorCartao(B) { // qual cartão dá mais prazo para uma compra feita hoje
  const l = R.cartoes(B).map((c) => ({ c, venc: R.datasDaFatura(c, R.faturaAtual(B, c)).venc })).sort((a, b) => b.venc.localeCompare(a.venc));
  return l.length > 1 && l[0].venc > l[1].venc ? { ...l[0], dias: diasEntre(hoje(), l[0].venc) } : null;
}

// Lista "Para resolver", do mais urgente para o menos.
export function pendencias(E, { temPin = true } = {}) {
  const B = E.B, h = hoje(), M = mesAtual(), r = [], por = (o) => r.push(o);
  E.falhas.forEach((f, i) => por({ tom: 'ruim', ic: 'alerta', titulo: `Não foi salvo${f.nome ? ': ' + f.nome : ''}`, texto: f.erro, a: 'falha', id: i }));
  const atras = R.agenda(B, 0).filter((i) => i.atrasado), tot = atras.reduce((s, i) => s + i.valor, 0);
  if (atras.length) por({ tom: 'ruim', ic: 'relogio', titulo: atras.length === 1 ? `${atras[0].titulo} está atrasada` : `${atras.length} pagamentos atrasados`, texto: `${brl(tot)} · ${atras.length === 1 ? 'venceu ' + quando(atras[0].data) : 'o mais antigo venceu ' + quando(atras[0].data)}`, ir: 'compromissos' });
  cobertura(B).filter((x) => x.falta > 0).forEach((x) => por({ tom: 'atencao', ic: 'banco', titulo: `Faltam ${brl(x.falta)} na conta ${x.c.nome}`, texto: `Tem ${brl(x.saldo)} e saem ${brl(x.sai)} em 20 dias. Não cobre ${x.quebra.titulo}, ${dataCurta(x.quebra.data)}.`, ir: 'compromissos' }));
  const n = novosParaConferir(B);
  if (n.length) por({ tom: 'info', ic: 'banco', titulo: plural(n.length, 'lançamento do banco para conferir', 'lançamentos do banco para conferir'), texto: 'Confirme com um toque', ir: 'bancos' });
  const erros = B.bancos.filter((b) => b.conta && b.modo !== 'ignorar' && b.situacao === 'erro'), au = B.automacao;
  if (erros.length) por({ tom: 'atencao', ic: 'nuvem', titulo: `${[...new Set(erros.map((b) => b.instituicao))].join(', ')}: conexão com problema`, texto: erros[0].erro || 'Abra o Meu Pluggy e reconecte', ir: 'bancos' });
  (au.bancos || []).filter((b) => b.vence && diasEntre(h, b.vence) <= 15).forEach((b) => por({ tom: 'atencao', ic: 'cadeado', titulo: `A chave do Pluggy de ${b.nome} ${b.vence < h ? 'venceu' : 'vence ' + quando(b.vence)}`, texto: 'Crie outra no Meu Pluggy e cole no menu Finanças da planilha', ir: 'bancos' }));
  V.alertasVeiculos(B).forEach(({ v, r: x }) => por({ tom: x.situacao === 'vencida' ? 'atencao' : 'info', ic: 'chave', titulo: `${v.nome}: ${x.nome}`, texto: textoRevisao(x), ir: 'veiculo/' + v.id + '/revisoes' }));
  R.orcamentos(B, M).filter((o) => o.p >= 0.85).slice(0, 3).forEach((o) => por({ tom: o.p > 1 ? 'atencao' : 'info', ic: 'alvo', titulo: o.p > 1 ? `${o.nome} passou do limite` : `${o.nome} está perto do limite`, texto: `${brl(o.v)} de ${brl(o.limite)} em ${soMes(M)}`, ir: 'orcamentos' }));
  const diaBackup = au.backup ? String(au.backup).slice(0, 10) : '';
  if (B.api >= 3 && (!au.ligada || (diaBackup && diasEntre(diaBackup, h) > 3))) por({ tom: 'atencao', ic: 'historico', titulo: au.ligada ? `Último backup ${quando(diaBackup)}` : 'A rotina diária está desligada', texto: 'Na planilha: menu Finanças › Preparar', ir: 'seguranca' });
  if (!temPin && !E.ui.semPin && E.cfg) por({ tom: 'info', ic: 'cadeado', titulo: 'Proteja o app com um PIN', texto: 'Os dados ficam cifrados neste aparelho', ir: 'seguranca' });
  return r;
}
export function textoRevisao(x) {
  const km = x.faltaKm === null ? '' : x.faltaKm > 0 ? `faltam ${Math.round(x.faltaKm).toLocaleString('pt-BR')} km` : `passou ${Math.round(-x.faltaKm).toLocaleString('pt-BR')} km`;
  const dias = x.faltaDias === null ? '' : x.faltaDias > 0 ? `vence ${quando(x.limData)}` : x.faltaDias === 0 ? 'vence hoje' : `venceu ${quando(x.limData)}`;
  if (x.situacao === 'vencida') return [x.faltaKm !== null && x.faltaKm <= 0 ? km : '', x.faltaDias !== null && x.faltaDias <= 0 ? dias : ''].filter(Boolean).join(' · '); // o que ainda falta confundiria
  return [km, dias].filter(Boolean).join(' · ') || 'diga quando foi feita pela última vez';
}

// Conferência com o banco: igual, diferente ou esperando você conferir o que chegou.
export function situacaoDoBanco(B, c) {
  const x = R.conferirBancos(B).find((k) => k.c.id === c.id);
  if (!x) return null;
  return { ...x, tom: Math.abs(x.dif) < 0.05 ? 'bom' : x.esperando ? 'info' : 'atencao', texto: Math.abs(x.dif) < 0.05 ? 'igual ao banco' : x.esperando ? plural(x.esperando, 'para conferir', 'para conferir') : `banco: ${brl(num(x.banco))}` };
}
export const comparar = (v, ref) => (ref > 0.004 ? Math.round((v / ref - 1) * 100) : null);
export const mesesEmVolta = (ym, antes, depois) => Array.from({ length: antes + depois + 1 }, (_, i) => somaMes(ym, i - antes));
