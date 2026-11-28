import type { Meta } from './tipos';
import type { Insight } from './sobras';
import { mesDe } from './fluxo';

export type SituacaoMeta = 'concluida' | 'atrasada' | 'no_prazo' | 'sem_prazo';

export interface AnaliseMeta {
  guardado: number;
  falta: number;
  /** de 0 a 1 */
  progresso: number;
  situacao: SituacaoMeta;
  /** meses até o prazo, contando o mês atual (0 se já passou ou não há prazo) */
  mesesRestantes: number;
  /** quanto guardar por mês para chegar no prazo (null sem prazo ou já concluída) */
  porMes: number | null;
  /** quanto já foi guardado no mês atual (aportes menos retiradas) */
  guardadoEsteMes: number;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

export const totalGuardado = (m: Meta) => centavos(m.aportes.reduce((s, a) => s + a.valor, 0));

/** Meses de "AAAA-MM" até "AAAA-MM", contando os dois (mesmo mês = 1). Negativo se o fim já passou. */
export function mesesAte(mesAtual: string, mesFinal: string): number {
  const [a1, m1] = mesAtual.split('-').map(Number);
  const [a2, m2] = mesFinal.split('-').map(Number);
  return (a2 - a1) * 12 + (m2 - m1) + 1;
}

export function analisarMeta(m: Meta, hoje: string): AnaliseMeta {
  const guardado = totalGuardado(m);
  const falta = centavos(Math.max(m.valorAlvo - guardado, 0));
  const progresso = m.valorAlvo > 0 ? Math.min(Math.max(guardado / m.valorAlvo, 0), 1) : 0;
  const mesHoje = mesDe(hoje);
  const guardadoEsteMes = centavos(m.aportes.filter((a) => !a.inicial && mesDe(a.data) === mesHoje).reduce((s, a) => s + a.valor, 0));

  if (falta === 0) return { guardado, falta, progresso: 1, situacao: 'concluida', mesesRestantes: 0, porMes: null, guardadoEsteMes };
  if (!m.prazo) return { guardado, falta, progresso, situacao: 'sem_prazo', mesesRestantes: 0, porMes: null, guardadoEsteMes };

  if (m.prazo < hoje) return { guardado, falta, progresso, situacao: 'atrasada', mesesRestantes: 0, porMes: falta, guardadoEsteMes };
  const meses = Math.max(mesesAte(mesHoje, mesDe(m.prazo)), 1);
  // o que já foi guardado este mês conta para a parcela deste mês
  const porMes = centavos((falta + Math.max(guardadoEsteMes, 0)) / meses);
  return { guardado, falta, progresso, situacao: 'no_prazo', mesesRestantes: meses, porMes, guardadoEsteMes };
}

/** Soma do que é preciso guardar por mês nas metas dentro do prazo (atrasadas ficam de fora). */
export function totalPorMes(metas: Meta[], hoje: string): number {
  return centavos(metas.reduce((s, m) => {
    const a = analisarMeta(m, hoje);
    return s + (a.situacao === 'no_prazo' ? a.porMes! : 0);
  }, 0));
}

/** Ordem da lista: abertas com prazo mais perto primeiro, depois sem prazo, concluídas no fim. */
export function ordenarMetas(metas: Meta[], hoje: string): Meta[] {
  const peso = (m: Meta) => {
    const s = analisarMeta(m, hoje).situacao;
    return s === 'atrasada' ? 0 : s === 'no_prazo' ? 1 : s === 'sem_prazo' ? 2 : 3;
  };
  return [...metas].sort((a, b) => peso(a) - peso(b) || (a.prazo ?? '9').localeCompare(b.prazo ?? '9') || a.nome.localeCompare(b.nome));
}

/** Dica sobre as metas, comparando o que elas pedem por mês com a sobra do mês. */
export function dicaMetas(e: { metas: Meta[]; sobraMensal: number; temDividaCara: boolean; hoje: string }): Insight | null {
  const abertas = e.metas.filter((m) => analisarMeta(m, e.hoje).situacao === 'no_prazo');
  if (abertas.length === 0) return null;
  const precisa = totalPorMes(abertas, e.hoje);
  if (precisa === 0) return null;
  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  if (e.temDividaCara) {
    return {
      nivel: 'info',
      titulo: `Suas metas pedem ${fmt(precisa)} por mês`,
      texto: 'Como você tem dívida com juros altos, quitar ela primeiro rende mais do que guardar. Se der, mantenha um valor pequeno nas metas e alongue os prazos.',
    };
  }
  if (e.sobraMensal >= precisa) {
    return {
      nivel: 'acao',
      titulo: `Separe ${fmt(precisa)} para suas metas`,
      texto: `É o que ${abertas.length === 1 ? 'sua meta pede' : 'suas metas pedem'} por mês para chegar no prazo, e cabe na sobra de ${fmt(e.sobraMensal)}. Guarde assim que o dinheiro entrar.`,
    };
  }
  return {
    nivel: 'alerta',
    titulo: `Suas metas pedem ${fmt(precisa)} por mês`,
    texto: `A sobra deste mês é ${fmt(Math.max(e.sobraMensal, 0))}. Para não atrasar, corte algum gasto, aumente os prazos ou reduza o valor de alguma meta.`,
  };
}
