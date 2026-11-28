import { describe, expect, it } from 'vitest';
import { avaliarTrilha, nivelAtual, quizAprovado } from './trilha';
import { aliquotaIR, emUmAno, juroReal, lerCotacoes, lerSerieBcb, poupancaAnual } from './mercado';
import { receitaMediaMensal } from './fluxo';
import { NIVEIS } from '../content/trilha';

const base = { reservaAtual: 0, metaReserva: 12000, temDividaCara: false, sobraMensal: 500, quizzes: [] as number[] };

describe('trilha', () => {
  it('começa só com o nível 1 aberto', () => {
    const n = avaliarTrilha(base);
    expect(n.map((x) => x.liberado)).toEqual([true, false, false, false]);
    expect(nivelAtual(n)).toBe(1);
  });
  it('nível 2 exige reserva completa, sem dívida cara, sobra positiva e quiz 1', () => {
    const pronto = { ...base, reservaAtual: 12000, quizzes: [1] };
    expect(avaliarTrilha(pronto)[1].liberado).toBe(true);
    expect(avaliarTrilha({ ...pronto, reservaAtual: 11999 })[1].liberado).toBe(false);
    expect(avaliarTrilha({ ...pronto, temDividaCara: true })[1].liberado).toBe(false);
    expect(avaliarTrilha({ ...pronto, sobraMensal: -1 })[1].liberado).toBe(false);
    expect(avaliarTrilha({ ...pronto, quizzes: [] })[1].liberado).toBe(false);
  });
  it('sem despesas registradas não há meta, então trava', () => {
    const n = avaliarTrilha({ ...base, metaReserva: 0, reservaAtual: 5000, quizzes: [1] });
    expect(n[1].liberado).toBe(false);
    expect(n[1].requisitos[0].texto).toContain('Registrar suas despesas');
  });
  it('cada nível seguinte pede o quiz do anterior', () => {
    const tudo = { ...base, reservaAtual: 12000, quizzes: [1, 2, 3] };
    expect(nivelAtual(avaliarTrilha(tudo))).toBe(4);
    expect(nivelAtual(avaliarTrilha({ ...tudo, quizzes: [1, 2] }))).toBe(3);
    // se a reserva for usada, os níveis voltam a travar
    expect(nivelAtual(avaliarTrilha({ ...tudo, reservaAtual: 3000 }))).toBe(1);
  });
  it('quiz só passa com tudo certo', () => {
    expect(quizAprovado([1, 2, 0], [1, 2, 0])).toBe(true);
    expect(quizAprovado([1, 2, 1], [1, 2, 0])).toBe(false);
    expect(quizAprovado([1, null, 0], [1, 2, 0])).toBe(false);
  });
  it('conteúdo: 4 níveis, 3 perguntas cada, resposta certa válida', () => {
    expect(NIVEIS.map((n) => n.id)).toEqual([1, 2, 3, 4]);
    for (const n of NIVEIS) {
      expect(n.quiz).toHaveLength(3);
      for (const q of n.quiz) expect(q.correta).toBeLessThan(q.opcoes.length);
    }
  });
});

describe('mercado', () => {
  it('poupança: 0,5% ao mês com Selic alta, 70% da Selic com Selic baixa', () => {
    expect(poupancaAnual(13.75)).toBe(6.17);
    expect(poupancaAnual(7)).toBe(4.9);
  });
  it('IR regressivo e rendimento em 1 ano', () => {
    expect(aliquotaIR(100)).toBe(0.225);
    expect(aliquotaIR(365)).toBe(0.175);
    expect(aliquotaIR(800)).toBe(0.15);
    expect(emUmAno(1000, 13.65, true)).toBe(1112.61);
    expect(emUmAno(1000, 13.65, false)).toBe(1136.5);
  });
  it('juro real desconta a inflação', () => {
    expect(juroReal(13.65, 4.63)).toBe(8.62);
  });
  it('lê a série do Banco Central', () => {
    expect(lerSerieBcb([{ data: '01/10/2026', valor: '4.63' }])).toEqual({ valor: 4.63, data: '2026-10-01' });
    expect(() => lerSerieBcb([])).toThrow();
  });
  it('lê cotações da brapi e ignora papéis sem preço', () => {
    const json = { results: [
      { symbol: 'PETR4', regularMarketPrice: 42.14, regularMarketChangePercent: -2.43, fiftyTwoWeekLow: 29.53, fiftyTwoWeekHigh: 59.79, priceEarnings: 3.87 },
      { symbol: 'XXXX3' },
    ] };
    expect(lerCotacoes(json)).toEqual([{ ticker: 'PETR4', preco: 42.14, variacaoDia: -2.43, minimo52: 29.53, maximo52: 59.79, pl: 3.87 }]);
    expect(() => lerCotacoes({ error: true })).toThrow();
  });
  it('receita média mensal', () => {
    const l = [
      { tipo: 'receita' as const, descricao: 's', valor: 3000, data: '2026-10-05', categoria: 'Salário', recorrente: true },
      { tipo: 'receita' as const, descricao: 's', valor: 4000, data: '2026-11-05', categoria: 'Salário', recorrente: true },
    ];
    expect(receitaMediaMensal(l, '2026-11')).toBe(3500);
  });
});
