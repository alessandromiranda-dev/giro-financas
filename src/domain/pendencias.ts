import type { Pendencia } from './tipos';

/**
 * CDC art. 43 §1º: informações negativas não podem ficar mais de 5 anos
 * nos cadastros (Serasa, SPC, Boa Vista), contados do vencimento da dívida.
 * STJ, Súmula 323: a inscrição pode durar até o prazo máximo de 5 anos.
 */
export const ANOS_LIMITE_NEGATIVACAO = 5;

/** Dias entre consultas recomendadas aos órgãos. */
export const DIAS_RECONSULTA = 30;

const MS_DIA = 24 * 60 * 60 * 1000;

const parse = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
};

export function somarAnos(iso: string, anos: number): Date {
  const d = parse(iso);
  d.setFullYear(d.getFullYear() + anos);
  return d;
}

export interface AnalisePendencia {
  /** data em que a negativação deve sair do cadastro */
  dataLimite: Date;
  /** true se já passou dos 5 anos e o nome ainda está lá */
  prazoVencido: boolean;
  diasRestantes: number;
  precisaReconsultar: boolean;
  diasDesdeConsulta: number | null;
}

export function analisarPendencia(p: Pendencia, hoje: Date = new Date()): AnalisePendencia {
  const dataLimite = somarAnos(p.vencimento, ANOS_LIMITE_NEGATIVACAO);
  const diasRestantes = Math.ceil((dataLimite.getTime() - hoje.getTime()) / MS_DIA);
  const diasDesdeConsulta = p.ultimaConsulta
    ? Math.floor((hoje.getTime() - parse(p.ultimaConsulta).getTime()) / MS_DIA)
    : null;
  return {
    dataLimite,
    prazoVencido: diasRestantes <= 0,
    diasRestantes,
    precisaReconsultar: diasDesdeConsulta === null || diasDesdeConsulta >= DIAS_RECONSULTA,
    diasDesdeConsulta,
  };
}

/**
 * Valor de alçada do Juizado Especial Cível (Lei 9.099/95):
 * - até 20 salários mínimos: pode entrar sem advogado
 * - até 40 salários mínimos: precisa de advogado
 */
export function canalJudicial(valorCausa: number, salarioMinimo: number) {
  if (valorCausa <= 20 * salarioMinimo) return 'Juizado Especial Cível, sem precisar de advogado';
  if (valorCausa <= 40 * salarioMinimo) return 'Juizado Especial Cível, com advogado';
  return 'Justiça comum, com advogado ou Defensoria Pública';
}

export const formatarData = (d: Date | string) =>
  (typeof d === 'string' ? parse(d) : d).toLocaleDateString('pt-BR');

export const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
