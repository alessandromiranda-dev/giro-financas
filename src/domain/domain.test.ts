import { describe, expect, it } from 'vitest';
import type { Divida, Lancamento, Pendencia } from './tipos';
import { ordenarDividas, simularQuitacao } from './dividas';
import { recomendarSobra } from './sobras';
import { analisarPendencia, canalJudicial } from './pendencias';
import { categoriasAcimaDaMedia, resumoDoMes, ultimosMeses } from './fluxo';

const dividas: Divida[] = [
  { credor: 'Empréstimo', tipo: 'emprestimo_pessoal', saldo: 5000, jurosMensal: 4, parcelaMinima: 300, emAtraso: false },
  { credor: 'Loja', tipo: 'outros', saldo: 400, jurosMensal: 2, parcelaMinima: 50, emAtraso: false },
  { credor: 'Cartão', tipo: 'cartao_rotativo', saldo: 2000, jurosMensal: 3, parcelaMinima: 100, emAtraso: true },
];

describe('ordenarDividas', () => {
  it('avalanche: rotativo primeiro, depois maior juros', () => {
    expect(ordenarDividas(dividas, 'avalanche').map((d) => d.credor)).toEqual(['Cartão', 'Empréstimo', 'Loja']);
  });
  it('bola de neve: rotativo primeiro, depois menor saldo', () => {
    expect(ordenarDividas(dividas, 'bola_de_neve').map((d) => d.credor)).toEqual(['Cartão', 'Loja', 'Empréstimo']);
  });
  it('ignora dívidas quitadas', () => {
    expect(ordenarDividas([{ ...dividas[0], saldo: 0 }], 'avalanche')).toHaveLength(0);
  });
});

describe('simularQuitacao', () => {
  it('quita tudo e avalanche paga menos juros que bola de neve', () => {
    const av = simularQuitacao(dividas, 'avalanche', 1000);
    const bn = simularQuitacao(dividas, 'bola_de_neve', 1000);
    expect(av.impossivel).toBe(false);
    expect(bn.impossivel).toBe(false);
    expect(av.quitacao).toHaveLength(3);
    expect(av.totalJuros).toBeLessThanOrEqual(bn.totalJuros);
  });
  it('marca impossível quando o orçamento não cobre os juros', () => {
    const r = simularQuitacao([{ ...dividas[0], parcelaMinima: 10 }], 'avalanche', 10, 120);
    expect(r.impossivel).toBe(true);
  });
});

describe('recomendarSobra', () => {
  const base = { sobraMensal: 500, despesaMedia: 2000, reservaAtual: 0, mesesReserva: 6, dividas: [] as Divida[] };
  it('sobra negativa gera alerta', () => {
    expect(recomendarSobra({ ...base, sobraMensal: -100 })[0].nivel).toBe('alerta');
  });
  it('dívida cara tem prioridade sobre reserva', () => {
    expect(recomendarSobra({ ...base, dividas })[0].titulo).toContain('Cartão');
  });
  it('sem dívida cara, monta reserva', () => {
    expect(recomendarSobra(base)[0].titulo).toContain('reserva');
  });
  it('reserva completa sugere diversificar', () => {
    expect(recomendarSobra({ ...base, reservaAtual: 12000 })[0].titulo).toContain('diversificar');
  });
});

describe('analisarPendencia', () => {
  const p: Pendencia = { orgao: 'Serasa', credor: 'X', valor: 100, vencimento: '2020-01-10', reconhece: true };
  it('detecta prazo de 5 anos vencido', () => {
    const a = analisarPendencia(p, new Date(2026, 0, 1));
    expect(a.prazoVencido).toBe(true);
    expect(a.dataLimite.getFullYear()).toBe(2025);
  });
  it('ainda dentro do prazo', () => {
    expect(analisarPendencia({ ...p, vencimento: '2024-06-01' }, new Date(2026, 0, 1)).prazoVencido).toBe(false);
  });
  it('pede reconsulta após 30 dias', () => {
    const a = analisarPendencia({ ...p, ultimaConsulta: '2025-11-01' }, new Date(2026, 0, 1));
    expect(a.precisaReconsultar).toBe(true);
  });
  it('canal judicial por valor', () => {
    expect(canalJudicial(1000, 1500)).toContain('sem precisar');
    expect(canalJudicial(50000, 1500)).toContain('com advogado');
    expect(canalJudicial(100000, 1500)).toContain('comum');
  });
});

describe('fluxo', () => {
  const ls: Lancamento[] = [
    { tipo: 'receita', descricao: 's', valor: 3000, data: '2026-11-05', categoria: 'Salário', recorrente: true },
    { tipo: 'despesa', descricao: 'm', valor: 1000, data: '2026-11-10', categoria: 'Lazer', recorrente: false },
    { tipo: 'despesa', descricao: 'm', valor: 300, data: '2026-10-10', categoria: 'Lazer', recorrente: false },
  ];
  it('resumo do mês', () => {
    expect(resumoDoMes(ls, '2026-11')).toEqual({ mes: '2026-11', receitas: 3000, despesas: 1000, sobra: 2000 });
  });
  it('últimos meses atravessa o ano', () => {
    expect(ultimosMeses('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02']);
  });
  it('categoria acima da média', () => {
    expect(categoriasAcimaDaMedia(ls, '2026-11')[0].categoria).toBe('Lazer');
  });
});
