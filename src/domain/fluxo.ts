import type { Lancamento } from './tipos';

/** "2026-11" a partir de "2026-11-28" */
export const mesDe = (data: string) => data.slice(0, 7);

export interface ResumoMes {
  mes: string;
  receitas: number;
  despesas: number;
  sobra: number;
}

export function resumoDoMes(lancamentos: Lancamento[], mes: string): ResumoMes {
  let receitas = 0;
  let despesas = 0;
  for (const l of lancamentos) {
    if (mesDe(l.data) !== mes) continue;
    if (l.tipo === 'receita') receitas += l.valor;
    else despesas += l.valor;
  }
  return { mes, receitas, despesas, sobra: receitas - despesas };
}

/** Lista dos últimos `n` meses (inclui o mês de referência), do mais antigo ao mais novo. */
export function ultimosMeses(mesRef: string, n: number): string[] {
  const [ano, mes] = mesRef.split('-').map(Number);
  const lista: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(ano, mes - 1 - i, 1);
    lista.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return lista;
}

export function historico(lancamentos: Lancamento[], mesRef: string, n = 6): ResumoMes[] {
  return ultimosMeses(mesRef, n).map((m) => resumoDoMes(lancamentos, m));
}

export function gastosPorCategoria(lancamentos: Lancamento[], mes: string) {
  const mapa = new Map<string, number>();
  for (const l of lancamentos) {
    if (l.tipo !== 'despesa' || mesDe(l.data) !== mes) continue;
    mapa.set(l.categoria, (mapa.get(l.categoria) ?? 0) + l.valor);
  }
  return [...mapa.entries()]
    .map(([categoria, valor]) => ({ categoria, valor }))
    .sort((a, b) => b.valor - a.valor);
}

/** Média de despesa mensal considerando apenas meses que tiveram algum lançamento. */
export function despesaMediaMensal(lancamentos: Lancamento[], mesRef: string, n = 6): number {
  const meses = historico(lancamentos, mesRef, n).filter((r) => r.receitas > 0 || r.despesas > 0);
  if (meses.length === 0) return 0;
  return meses.reduce((s, r) => s + r.despesas, 0) / meses.length;
}

/**
 * Categorias cujo gasto no mês atual ficou X% acima da média dos meses anteriores.
 */
export function categoriasAcimaDaMedia(
  lancamentos: Lancamento[],
  mesRef: string,
  limiar = 0.3,
): { categoria: string; atual: number; media: number }[] {
  const anteriores = ultimosMeses(mesRef, 4).slice(0, 3);
  const atual = gastosPorCategoria(lancamentos, mesRef);
  const resultado = [];
  for (const { categoria, valor } of atual) {
    const valoresAnt = anteriores.map(
      (m) => gastosPorCategoria(lancamentos, m).find((g) => g.categoria === categoria)?.valor ?? 0,
    );
    const comDados = valoresAnt.filter((v) => v > 0);
    if (comDados.length === 0) continue;
    const media = comDados.reduce((a, b) => a + b, 0) / comDados.length;
    if (valor > media * (1 + limiar)) resultado.push({ categoria, atual: valor, media });
  }
  return resultado;
}

let discreto = false;
/** Modo discreto: os valores em reais aparecem como "R$ ••••" em todas as telas. */
export const definirDiscreto = (v: boolean) => { discreto = v; };

export const brl = (v: number) =>
  discreto ? 'R$ ••••' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Converte o que a pessoa digitou ("1.234,56", "1234,56" ou "1234.56") em número. */
export function lerValor(texto: string): number {
  const t = texto.trim().replace(/\s|R\$/g, '');
  // "2.000" e "1.500.000" são milhares; "12.5" e "1234.56" são decimais
  const soMilhar = /^\d{1,3}(\.\d{3})+$/.test(t);
  const normal = t.includes(',') || soMilhar ? t.replace(/\./g, '').replace(',', '.') : t;
  const n = Number(normal);
  return Number.isFinite(n) ? n : 0;
}

/** Mostra um número para edição: 1234.5 → "1234,50". */
export const valorParaTexto = (v: number) => (v ? v.toFixed(2).replace('.', ',') : '');

/** "2026-11" → "novembro de 2026" (ou só "novembro"). */
export function rotuloMes(mes: string, comAno = true): string {
  const [ano, m] = mes.split('-').map(Number);
  const d = new Date(ano, m - 1, 1);
  return d.toLocaleDateString('pt-BR', comAno ? { month: 'long', year: 'numeric' } : { month: 'long' });
}

/** Soma `n` meses a "AAAA-MM" (n pode ser negativo). */
export function somarMeses(mes: string, n: number): string {
  const [ano, m] = mes.split('-').map(Number);
  const d = new Date(ano, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Média de receita mensal considerando apenas meses que tiveram algum lançamento. */
export function receitaMediaMensal(lancamentos: Lancamento[], mesRef: string, n = 6): number {
  const meses = historico(lancamentos, mesRef, n).filter((r) => r.receitas > 0 || r.despesas > 0);
  if (meses.length === 0) return 0;
  return meses.reduce((s, r) => s + r.receitas, 0) / meses.length;
}
