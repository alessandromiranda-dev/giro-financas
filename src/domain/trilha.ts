import type { IdNivel } from '../content/trilha';

export interface Requisito {
  texto: string;
  ok: boolean;
}

export interface EstadoNivel {
  id: IdNivel;
  liberado: boolean;
  /** o que falta para liberar este nível (vazio no nível 1) */
  requisitos: Requisito[];
  quizAprovado: boolean;
}

export interface EntradaTrilha {
  reservaAtual: number;
  metaReserva: number;
  temDividaCara: boolean;
  sobraMensal: number;
  /** níveis cujo quiz foi aprovado */
  quizzes: number[];
}

/**
 * Travas da trilha. O nível 1 (reserva) está sempre aberto.
 * Os demais exigem: base financeira em dia (reserva completa, sem dívida cara, sem gastar mais
 * do que ganha) e o quiz do nível anterior aprovado. Se a base piorar, os níveis voltam a travar.
 */
export function avaliarTrilha(e: EntradaTrilha): EstadoNivel[] {
  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const temMeta = e.metaReserva > 0;
  const reservaOk = temMeta && e.reservaAtual >= e.metaReserva;
  const base: Requisito[] = [
    {
      texto: temMeta
        ? `Reserva de emergência completa (${fmt(e.reservaAtual)} de ${fmt(e.metaReserva)})`
        : 'Registrar suas despesas para calcular a reserva',
      ok: reservaOk,
    },
    { texto: 'Nenhuma dívida com juros acima de 1% ao mês', ok: !e.temDividaCara },
    { texto: 'Gastar menos do que ganha neste mês', ok: e.sobraMensal >= 0 },
  ];
  const aprovado = (n: number) => e.quizzes.includes(n);

  const niveis: EstadoNivel[] = [{ id: 1, liberado: true, requisitos: [], quizAprovado: aprovado(1) }];
  for (const id of [2, 3, 4] as IdNivel[]) {
    const anterior = niveis[niveis.length - 1];
    const requisitos: Requisito[] = [
      ...(id === 2 ? base : [{ texto: `Nível ${id - 1} liberado`, ok: anterior.liberado }]),
      { texto: `Quiz do nível ${id - 1} aprovado`, ok: anterior.quizAprovado },
    ];
    niveis.push({ id, liberado: requisitos.every((r) => r.ok), requisitos, quizAprovado: aprovado(id) });
  }
  return niveis;
}

/** Nível mais alto liberado (1 a 4). */
export const nivelAtual = (niveis: EstadoNivel[]): IdNivel => [...niveis].reverse().find((n) => n.liberado)!.id;

/** Quiz aprovado só com todas as respostas certas. */
export const quizAprovado = (respostas: (number | null)[], corretas: number[]) =>
  respostas.length === corretas.length && respostas.every((r, i) => r === corretas[i]);
