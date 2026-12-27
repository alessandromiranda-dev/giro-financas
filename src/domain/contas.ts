import type { Conta, Lancamento, TipoConta } from './tipos';

export const NOMES_TIPO_CONTA: Record<TipoConta, string> = {
  conta: 'Conta no banco',
  dinheiro: 'Dinheiro na carteira',
  guardado: 'Poupança ou investimento',
};

const diaLocal = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * O lançamento mexe no saldo da conta? O saldo informado já inclui tudo o que aconteceu antes dele,
 * então só conta o que veio depois. No mesmo dia, vale o que foi lançado depois de informar o saldo.
 * Lançamentos futuros só entram quando o dia chega.
 */
export function mexeNoSaldo(conta: Conta, l: Lancamento, hoje: string): boolean {
  if (l.conta !== conta.uid || l.data > hoje) return false;
  const dia = diaLocal(conta.em);
  return l.data > dia || (l.data === dia && (l.lancadoEm ?? 0) > conta.em);
}

// "|| 0" evita o zero negativo, que apareceria como "-R$ 0,00"
const centavos = (v: number) => Math.round(v * 100) / 100 || 0;

/** Saldo de agora: o que a pessoa informou mais o que entrou e menos o que saiu desde então. */
export const saldoAtual = (conta: Conta, lancamentos: Lancamento[], hoje: string) =>
  centavos(lancamentos.reduce((s, l) => (mexeNoSaldo(conta, l, hoje) ? s + (l.tipo === 'receita' ? l.valor : -l.valor) : s), conta.saldo));

export interface ResumoContas {
  contas: (Conta & { atual: number })[];
  /** bancos e carteira: o que dá para usar no dia a dia (saldo negativo desconta) */
  disponivel: number;
  /** poupança e investimentos */
  guardado: number;
}

export function resumirContas(contas: Conta[], lancamentos: Lancamento[], hoje: string): ResumoContas {
  const lista = contas.map((c) => ({ ...c, atual: saldoAtual(c, lancamentos, hoje) }));
  const soma = (f: (c: Conta) => boolean) => centavos(lista.filter(f).reduce((s, c) => s + c.atual, 0));
  return { contas: lista, disponivel: soma((c) => c.tipo !== 'guardado'), guardado: soma((c) => c.tipo === 'guardado') };
}
