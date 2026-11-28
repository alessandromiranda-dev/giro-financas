// Cálculos com as taxas do dia e leitura das respostas das APIs (sem acesso à rede aqui).

export interface Taxas {
  /** meta Selic, % ao ano */
  selic: number;
  /** CDI, % ao ano */
  cdi: number;
  /** IPCA acumulado em 12 meses, % */
  ipca: number;
  /** data da informação mais recente (ISO) */
  data: string;
}

/**
 * Poupança: com Selic acima de 8,5% ao ano rende 0,5% ao mês + TR; senão, 70% da Selic + TR.
 * A TR é ignorada (costuma ser pequena). Retorna % ao ano.
 */
export function poupancaAnual(selic: number): number {
  const anual = selic > 8.5 ? (Math.pow(1.005, 12) - 1) * 100 : selic * 0.7;
  return Math.round(anual * 100) / 100;
}

/** Imposto de Renda da renda fixa pelo prazo (tabela regressiva). */
export function aliquotaIR(dias: number): number {
  if (dias <= 180) return 0.225;
  if (dias <= 360) return 0.2;
  if (dias <= 720) return 0.175;
  return 0.15;
}

/** Quanto R$ `valor` vira em 1 ano a uma taxa anual, já descontado o IR (se houver). */
export function emUmAno(valor: number, taxaAnual: number, comIR: boolean): number {
  const ganho = valor * (taxaAnual / 100);
  const liquido = comIR ? ganho * (1 - aliquotaIR(365)) : ganho;
  return Math.round((valor + liquido) * 100) / 100;
}

/** Juro real: quanto a taxa rende acima da inflação, em % ao ano. */
export const juroReal = (taxa: number, inflacao: number) =>
  Math.round(((1 + taxa / 100) / (1 + inflacao / 100) - 1) * 10000) / 100;

/** Lê a série do Banco Central: [{ data: "dd/mm/aaaa", valor: "13.75" }]. */
export function lerSerieBcb(json: unknown): { valor: number; data: string } {
  if (!Array.isArray(json) || json.length === 0) throw new Error('Série vazia');
  const ultimo = json[json.length - 1] as { data?: string; valor?: string };
  const valor = Number(ultimo.valor);
  const [d, m, a] = String(ultimo.data).split('/');
  if (!Number.isFinite(valor) || !a) throw new Error('Série em formato inesperado');
  return { valor, data: `${a}-${m}-${d}` };
}

export interface Cotacao {
  ticker: string;
  preco: number;
  variacaoDia: number;
  minimo52?: number;
  maximo52?: number;
  pl?: number;
}

export type ResultadoCotacao = Cotacao | { ticker: string; erro: 'sem_chave' | 'chave_invalida' | 'falhou' };

/** Lê a resposta da brapi.dev para uma consulta de vários papéis. */
export function lerCotacoes(json: unknown): Cotacao[] {
  const r = (json as { results?: Record<string, unknown>[] })?.results;
  if (!Array.isArray(r)) throw new Error('Resposta sem resultados');
  return r
    .filter((x) => typeof x.regularMarketPrice === 'number')
    .map((x) => ({
      ticker: String(x.symbol),
      preco: x.regularMarketPrice as number,
      variacaoDia: (x.regularMarketChangePercent as number) ?? 0,
      minimo52: x.fiftyTwoWeekLow as number | undefined,
      maximo52: x.fiftyTwoWeekHigh as number | undefined,
      pl: typeof x.priceEarnings === 'number' ? (x.priceEarnings as number) : undefined,
    }));
}
