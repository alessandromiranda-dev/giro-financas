// Tipos centrais do app. Valores monetários em reais (number), datas em ISO "AAAA-MM-DD".

export type TipoLancamento = 'receita' | 'despesa';

export interface Lancamento {
  id?: number;
  tipo: TipoLancamento;
  descricao: string;
  valor: number;
  data: string;
  categoria: string;
  recorrente: boolean;
  /** id da transação no extrato do banco, quando veio de uma importação (evita importar duas vezes) */
  importado?: string;
  /** uid da conta de onde saiu ou para onde foi o dinheiro (sem conta, não mexe em saldo) */
  conta?: string;
  /** quando foi lançado no app; diz se o saldo informado da conta já incluía este lançamento */
  lancadoEm?: number;
}

export type TipoConta = 'conta' | 'dinheiro' | 'guardado';

export interface Conta {
  uid: string;
  nome: string;
  tipo: TipoConta;
  /** saldo que a pessoa informou; pode ser negativo (cheque especial) */
  saldo: number;
  /** quando o saldo foi informado */
  em: number;
}

export type TipoDivida =
  | 'cartao_rotativo'
  | 'cheque_especial'
  | 'emprestimo_pessoal'
  | 'consignado'
  | 'financiamento'
  | 'outros';

export interface Divida {
  id?: number;
  credor: string;
  tipo: TipoDivida;
  saldo: number;
  /** juros ao mês, em % (ex.: 12.5 = 12,5% a.m.) */
  jurosMensal: number;
  parcelaMinima: number;
  emAtraso: boolean;
}

export type Orgao = 'Serasa' | 'SPC' | 'Boa Vista' | 'Cartório (protesto)' | 'Outro';

export interface Pendencia {
  id?: number;
  orgao: Orgao;
  credor: string;
  valor: number;
  /** data de vencimento original da dívida */
  vencimento: string;
  /** data em que o nome foi incluído no cadastro */
  inclusao?: string;
  /** data da última vez que você consultou o órgão */
  ultimaConsulta?: string;
  reconhece: boolean;
  observacoes?: string;
}

export interface Configuracao {
  id?: number;
  /** quanto você já tem guardado como reserva de emergência */
  reservaAtual: number;
  /** quantos meses de despesa a reserva deve cobrir */
  mesesReserva: number;
  /** tipo de trabalho, define a sugestão de meses de reserva */
  perfil?: 'clt' | 'autonomo' | 'servidor';
  /** níveis da trilha de investimentos com o quiz aprovado */
  quizzes?: number[];
  /** contas e carteira. Ficam na configuração para sincronizar também com versões antigas do app */
  contas?: Conta[];
}

export const CATEGORIAS_DESPESA = [
  'Moradia',
  'Alimentação',
  'Transporte',
  'Saúde',
  'Educação',
  'Lazer',
  'Contas (luz/água/internet)',
  'Assinaturas',
  'Compras',
  'Dívidas',
  'Outros',
];

export const CATEGORIAS_RECEITA = ['Salário', 'Freelance', 'Vendas', 'Rendimentos', 'Outros'];

export const NOMES_TIPO_DIVIDA: Record<TipoDivida, string> = {
  cartao_rotativo: 'Cartão (rotativo)',
  cheque_especial: 'Cheque especial',
  emprestimo_pessoal: 'Empréstimo pessoal',
  consignado: 'Consignado',
  financiamento: 'Financiamento',
  outros: 'Outros',
};

/** Dinheiro guardado (valor positivo) ou retirado (negativo) de uma meta. */
export interface Aporte {
  data: string;
  valor: number;
  /** valor que a pessoa já tinha ao criar a meta (não conta como guardado no mês) */
  inicial?: boolean;
}

export interface Meta {
  id?: number;
  nome: string;
  /** emoji que representa a meta */
  icone: string;
  valorAlvo: number;
  /** data limite em ISO (opcional) */
  prazo?: string;
  aportes: Aporte[];
  criadaEm: string;
}
