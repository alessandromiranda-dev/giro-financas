import type { Divida } from './tipos';

export type Metodo = 'avalanche' | 'bola_de_neve';

/** Tipos de dívida com juros tão altos que sempre vão para o topo da fila. */
const TIPOS_URGENTES = new Set(['cartao_rotativo', 'cheque_especial']);

/**
 * Ordena as dívidas na ordem sugerida de pagamento.
 *
 * - avalanche: maior juros primeiro (matematicamente economiza mais dinheiro)
 * - bola de neve: menor saldo primeiro (vitórias rápidas, ajuda na motivação)
 *
 * Em ambos, cartão rotativo e cheque especial vêm antes de tudo.
 */
export function ordenarDividas(dividas: Divida[], metodo: Metodo): Divida[] {
  const abertas = dividas.filter((d) => d.saldo > 0);
  return [...abertas].sort((a, b) => {
    const ua = TIPOS_URGENTES.has(a.tipo) ? 0 : 1;
    const ub = TIPOS_URGENTES.has(b.tipo) ? 0 : 1;
    if (ua !== ub) return ua - ub;
    if (metodo === 'avalanche') {
      return b.jurosMensal - a.jurosMensal || a.saldo - b.saldo;
    }
    return a.saldo - b.saldo || b.jurosMensal - a.jurosMensal;
  });
}

export interface ResultadoSimulacao {
  meses: number;
  totalJuros: number;
  totalPago: number;
  /** mês (1, 2, 3...) em que cada dívida foi quitada, por id/índice */
  quitacao: { credor: string; mes: number }[];
  /** true se o orçamento não cobre nem os juros e a dívida nunca acaba */
  impossivel: boolean;
}

/**
 * Simula mês a mês: aplica juros, paga o mínimo de todas e usa o que sobrar
 * do orçamento (`orcamentoMensal`) na primeira dívida da fila.
 * Quando uma dívida acaba, a parcela dela "rola" para a próxima (efeito bola de neve).
 */
export function simularQuitacao(
  dividas: Divida[],
  metodo: Metodo,
  orcamentoMensal: number,
  limiteMeses = 600,
): ResultadoSimulacao {
  const fila = ordenarDividas(dividas, metodo).map((d) => ({ ...d }));
  const quitacao: { credor: string; mes: number }[] = [];
  let totalJuros = 0;
  let totalPago = 0;
  let mes = 0;

  while (fila.some((d) => d.saldo > 0.005) && mes < limiteMeses) {
    mes++;
    // 1) juros do mês
    for (const d of fila) {
      if (d.saldo <= 0) continue;
      const j = d.saldo * (d.jurosMensal / 100);
      d.saldo += j;
      totalJuros += j;
    }
    // 2) pagamentos mínimos
    let disponivel = orcamentoMensal;
    for (const d of fila) {
      if (d.saldo <= 0) continue;
      const p = Math.min(d.parcelaMinima, d.saldo, Math.max(disponivel, 0));
      d.saldo -= p;
      disponivel -= p;
      totalPago += p;
    }
    // 3) o extra vai para a primeira da fila (e escorre para as seguintes)
    for (const d of fila) {
      if (disponivel <= 0) break;
      if (d.saldo <= 0) continue;
      const p = Math.min(d.saldo, disponivel);
      d.saldo -= p;
      disponivel -= p;
      totalPago += p;
    }
    for (const d of fila) {
      if (d.saldo <= 0.005 && !quitacao.some((q) => q.credor === d.credor)) {
        d.saldo = 0;
        quitacao.push({ credor: d.credor, mes });
      }
    }
  }

  const impossivel = fila.some((d) => d.saldo > 0.005);
  return { meses: mes, totalJuros, totalPago, quitacao, impossivel };
}

export const somaMinimos = (dividas: Divida[]) =>
  dividas.filter((d) => d.saldo > 0).reduce((s, d) => s + d.parcelaMinima, 0);

/** Converte juros ao mês em juros ao ano (composto). */
export const jurosAnual = (mensal: number) => (Math.pow(1 + mensal / 100, 12) - 1) * 100;
