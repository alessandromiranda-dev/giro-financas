import { useLiveQuery } from 'dexie-react-hooks';
import { CONFIG_PADRAO, db } from './db/db';
import { despesaMediaMensal, mesDe, resumoDoMes } from './domain/fluxo';
import { recomendarSobra } from './domain/sobras';
import { hojeISO } from './domain/pendencias';

/** Carrega todos os dados do banco local e recalcula quando algo muda. */
export function useDados() {
  const lidos = useLiveQuery(() => db.lancamentos.orderBy('data').reverse().toArray(), []);
  const lancamentos = lidos ?? [];
  const dividas = useLiveQuery(() => db.dividas.toArray(), []) ?? [];
  const pendencias = useLiveQuery(() => db.pendencias.toArray(), []) ?? [];
  const config = useLiveQuery(() => db.config.get(1), []) ?? CONFIG_PADRAO;
  /** true enquanto o banco ainda não respondeu (evita mostrar "vazio" por um instante) */
  const carregando = lidos === undefined;
  return { lancamentos, dividas, pendencias, config, carregando };
}

export function useInsights() {
  const dados = useDados();
  const mes = mesDe(hojeISO());
  const resumo = resumoDoMes(dados.lancamentos, mes);
  const despesaMedia = despesaMediaMensal(dados.lancamentos, mes) || resumo.despesas;
  const insights = recomendarSobra({
    sobraMensal: resumo.sobra,
    despesaMedia,
    reservaAtual: dados.config.reservaAtual,
    mesesReserva: dados.config.mesesReserva,
    dividas: dados.dividas,
  });
  return { ...dados, mes, resumo, despesaMedia, insights };
}
