import { describe, expect, it } from 'vitest';
import type { Divida, Lancamento, Meta, Pendencia } from './tipos';
import { analisarMeta, dicaMetas, mesesAte, ordenarMetas, totalPorMes } from './metas';
import { ordenarDividas, simularQuitacao } from './dividas';
import { recomendarSobra } from './sobras';
import { analisarPendencia, canalJudicial } from './pendencias';
import { categoriasAcimaDaMedia, lerValor, resumoDoMes, rotuloMes, somarMeses, ultimosMeses, valorParaTexto } from './fluxo';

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

describe('lerValor', () => {
  it('entende vírgula como decimal e ponto como milhar', () => {
    expect(lerValor('12,50')).toBe(12.5);
    expect(lerValor('1.234,56')).toBe(1234.56);
    expect(lerValor('R$ 2.000')).toBe(2000);
    expect(lerValor('1.500.000')).toBe(1500000);
  });
  it('sem vírgula, ponto é decimal', () => {
    expect(lerValor('1234.56')).toBe(1234.56);
    expect(lerValor('80')).toBe(80);
  });
  it('texto inválido vira zero', () => {
    expect(lerValor('')).toBe(0);
    expect(lerValor('abc')).toBe(0);
  });
  it('valorParaTexto volta para o formato com vírgula', () => {
    expect(valorParaTexto(1234.5)).toBe('1234,50');
    expect(valorParaTexto(0)).toBe('');
  });
});

describe('meses', () => {
  it('rotuloMes escreve o mês por extenso', () => {
    expect(rotuloMes('2026-11')).toBe('novembro de 2026');
    expect(rotuloMes('2026-03', false)).toBe('março');
  });
  it('somarMeses atravessa o ano nos dois sentidos', () => {
    expect(somarMeses('2026-12', 1)).toBe('2027-01');
    expect(somarMeses('2026-01', -1)).toBe('2025-12');
  });
});

describe('metas', () => {
  const hoje = '2026-11-28';
  const meta = (p: Partial<Meta>): Meta => ({ nome: 'Viagem', icone: '✈️', valorAlvo: 1200, aportes: [], criadaEm: '2026-01-01', ...p });

  it('mesesAte conta o mês atual e atravessa o ano', () => {
    expect(mesesAte('2026-11', '2026-11')).toBe(1);
    expect(mesesAte('2026-11', '2027-10')).toBe(12);
    expect(mesesAte('2026-11', '2026-10')).toBe(0);
  });
  it('divide o que falta pelos meses até o prazo', () => {
    const a = analisarMeta(meta({ prazo: '2027-10-15', aportes: [{ data: '2026-05-01', valor: 600 }] }), hoje);
    expect(a.guardado).toBe(600);
    expect(a.falta).toBe(600);
    expect(a.progresso).toBe(0.5);
    expect(a.situacao).toBe('no_prazo');
    expect(a.mesesRestantes).toBe(12);
    expect(a.porMes).toBe(50);
  });
  it('o que já foi guardado este mês conta para a parcela do mês', () => {
    const a = analisarMeta(meta({ prazo: '2027-10-15', aportes: [{ data: '2026-11-03', valor: 120 }] }), hoje);
    expect(a.guardadoEsteMes).toBe(120);
    expect(a.porMes).toBe(100);
  });
  it('valor inicial não conta como guardado no mês', () => {
    const a = analisarMeta(meta({ prazo: '2027-10-15', aportes: [{ data: '2026-11-28', valor: 200, inicial: true }] }), hoje);
    expect(a.guardado).toBe(200);
    expect(a.guardadoEsteMes).toBe(0);
    expect(a.porMes).toBe(83.33);
  });
  it('retiradas reduzem o guardado', () => {
    const a = analisarMeta(meta({ aportes: [{ data: '2026-10-01', valor: 500 }, { data: '2026-11-02', valor: -200 }] }), hoje);
    expect(a.guardado).toBe(300);
    expect(a.situacao).toBe('sem_prazo');
    expect(a.porMes).toBeNull();
  });
  it('prazo vencido vira atrasada e pede o que falta', () => {
    const a = analisarMeta(meta({ prazo: '2026-10-01', aportes: [{ data: '2026-05-01', valor: 1000 }] }), hoje);
    expect(a.situacao).toBe('atrasada');
    expect(a.porMes).toBe(200);
  });
  it('atingir o valor conclui a meta', () => {
    const a = analisarMeta(meta({ prazo: '2027-01-01', aportes: [{ data: '2026-05-01', valor: 1300 }] }), hoje);
    expect(a.situacao).toBe('concluida');
    expect(a.progresso).toBe(1);
    expect(a.falta).toBe(0);
  });
  it('total por mês e ordem da lista', () => {
    const viagem = meta({ id: 1, prazo: '2027-10-15' });
    const carro = meta({ id: 2, nome: 'Carro', valorAlvo: 300, prazo: '2026-12-31' });
    const livre = meta({ id: 3, nome: 'Livre' });
    const feita = meta({ id: 4, nome: 'Feita', valorAlvo: 10, aportes: [{ data: '2026-01-01', valor: 10 }] });
    expect(totalPorMes([viagem, carro, livre, feita], hoje)).toBe(250);
    const atrasada = meta({ id: 5, nome: 'Atrasada', prazo: '2026-01-01' });
    expect(totalPorMes([viagem, atrasada], hoje)).toBe(100);
    expect(ordenarMetas([feita, livre, viagem, carro], hoje).map((m) => m.id)).toEqual([2, 1, 3, 4]);
  });
});

describe('dicaMetas', () => {
  const hoje = '2026-11-28';
  const viagem: Meta = { nome: 'Viagem', icone: '✈️', valorAlvo: 1200, prazo: '2027-10-15', aportes: [], criadaEm: '2026-01-01' };
  it('sem metas abertas não dá dica', () => {
    expect(dicaMetas({ metas: [], sobraMensal: 500, temDividaCara: false, hoje })).toBeNull();
  });
  it('sobra cobre as metas', () => {
    const d = dicaMetas({ metas: [viagem], sobraMensal: 500, temDividaCara: false, hoje })!;
    expect(d.nivel).toBe('acao');
    expect(d.titulo).toContain('100,00');
    expect(d.texto).toContain('sua meta pede');
  });
  it('sobra não cobre as metas', () => {
    expect(dicaMetas({ metas: [viagem], sobraMensal: 40, temDividaCara: false, hoje })!.nivel).toBe('alerta');
  });
  it('com dívida cara, prioriza a dívida', () => {
    const d = dicaMetas({ metas: [viagem], sobraMensal: 500, temDividaCara: true, hoje })!;
    expect(d.nivel).toBe('info');
    expect(d.texto).toContain('quitar ela primeiro');
  });
});
