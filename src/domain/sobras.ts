import type { Divida } from './tipos';
import { ordenarDividas } from './dividas';

export type NivelInsight = 'alerta' | 'acao' | 'info';

export interface Insight {
  nivel: NivelInsight;
  titulo: string;
  texto: string;
}

/**
 * Juros a.m. acima do qual vale mais a pena quitar a dívida do que investir.
 * Referência: um investimento conservador rende perto de 1% a.m.
 */
export const LIMITE_JUROS_CARO = 1.0;

export interface EntradaSobra {
  sobraMensal: number;
  despesaMedia: number;
  reservaAtual: number;
  mesesReserva: number;
  dividas: Divida[];
}

/**
 * Regras (em ordem de prioridade) para decidir onde aplicar a sobra:
 * 1. Gastando mais do que ganha → cortar gastos antes de tudo.
 * 2. Dívida com juros caros → quitar.
 * 3. Sem reserva de emergência completa → montar reserva com liquidez diária.
 * 4. Reserva completa → diversificar.
 */
export function recomendarSobra(e: EntradaSobra): Insight[] {
  const insights: Insight[] = [];

  if (e.sobraMensal < 0) {
    insights.push({
      nivel: 'alerta',
      titulo: 'Você está gastando mais do que ganha',
      texto: `Faltam ${fmt(-e.sobraMensal)} neste mês. Antes de qualquer investimento, revise as categorias de maior gasto e evite novas dívidas (principalmente rotativo do cartão e cheque especial).`,
    });
    return insights;
  }

  if (e.sobraMensal === 0) {
    insights.push({
      nivel: 'info',
      titulo: 'Sem sobra este mês',
      texto: 'Registre suas receitas e despesas para o app calcular quanto sobra.',
    });
    return insights;
  }

  const caras = ordenarDividas(e.dividas, 'avalanche').filter(
    (d) => d.jurosMensal > LIMITE_JUROS_CARO,
  );
  if (caras.length > 0) {
    const alvo = caras[0];
    insights.push({
      nivel: 'acao',
      titulo: `Use a sobra para quitar: ${alvo.credor}`,
      texto: `Essa dívida cobra ${alvo.jurosMensal.toLocaleString('pt-BR')}% ao mês. Nenhum investimento seguro rende isso, então pagar ela é o melhor "investimento" agora. Coloque os ${fmt(e.sobraMensal)} de sobra nela, além da parcela mínima. Vale também ligar para o credor e pedir desconto à vista ou portabilidade para um juros menor.`,
    });
    return insights;
  }

  const metaReserva = e.despesaMedia * e.mesesReserva;
  if (e.reservaAtual < metaReserva) {
    const falta = metaReserva - e.reservaAtual;
    const meses = Math.ceil(falta / e.sobraMensal);
    insights.push({
      nivel: 'acao',
      titulo: 'Monte sua reserva de emergência',
      texto: `Meta: ${fmt(metaReserva)} (${e.mesesReserva} meses de despesa). Faltam ${fmt(falta)}, cerca de ${meses} ${meses === 1 ? 'mês' : 'meses'} guardando a sobra atual. Use aplicações com liquidez diária e baixo risco, como Tesouro Selic ou CDB de liquidez diária que pague 100% do CDI ou mais.`,
    });
    return insights;
  }

  insights.push({
    nivel: 'info',
    titulo: 'Reserva completa: hora de diversificar',
    texto: `Sua reserva já cobre ${e.mesesReserva} meses. A sobra de ${fmt(e.sobraMensal)} pode ir para objetivos de prazo maior, como Tesouro IPCA+, CDBs mais longos ou fundos. Estude antes de investir em renda variável. Isto é educativo e não é recomendação de investimento.`,
  });
  return insights;
}

const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
