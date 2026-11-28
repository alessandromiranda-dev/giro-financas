import { useLiveQuery } from 'dexie-react-hooks';
import { CONFIG_PADRAO, db } from './db/db';
import { despesaMediaMensal, mesDe, resumoDoMes } from './domain/fluxo';
import { LIMITE_JUROS_CARO, recomendarSobra } from './domain/sobras';
import { dicaMetas } from './domain/metas';
import { avaliarTrilha } from './domain/trilha';
import { hojeISO } from './domain/pendencias';

/** Carrega todos os dados do banco local e recalcula quando algo muda. */
export function useDados() {
  const lidos = useLiveQuery(() => db.lancamentos.orderBy('data').reverse().toArray(), []);
  const lancamentos = lidos ?? [];
  const dividas = useLiveQuery(() => db.dividas.toArray(), []) ?? [];
  const pendencias = useLiveQuery(() => db.pendencias.toArray(), []) ?? [];
  const config = useLiveQuery(() => db.config.get(1), []) ?? CONFIG_PADRAO;
  const metas = useLiveQuery(() => db.metas.toArray(), []) ?? [];
  /** true enquanto o banco ainda não respondeu (evita mostrar "vazio" por um instante) */
  const carregando = lidos === undefined;
  return { lancamentos, dividas, pendencias, config, metas, carregando };
}

export function useInsights() {
  const dados = useDados();
  const hoje = hojeISO();
  const mes = mesDe(hoje);
  const resumo = resumoDoMes(dados.lancamentos, mes);
  const despesaMedia = despesaMediaMensal(dados.lancamentos, mes) || resumo.despesas;
  const insights = recomendarSobra({
    sobraMensal: resumo.sobra,
    despesaMedia,
    reservaAtual: dados.config.reservaAtual,
    mesesReserva: dados.config.mesesReserva,
    dividas: dados.dividas,
  });
  const temDividaCara = dados.dividas.some((d) => d.saldo > 0 && d.jurosMensal > LIMITE_JUROS_CARO);
  const dica = dicaMetas({ metas: dados.metas, sobraMensal: resumo.sobra, temDividaCara, hoje });
  if (dica) insights.push(dica);
  const metaReserva = despesaMedia * dados.config.mesesReserva;
  const trilha = avaliarTrilha({
    reservaAtual: dados.config.reservaAtual,
    metaReserva,
    temDividaCara,
    sobraMensal: resumo.sobra,
    quizzes: dados.config.quizzes ?? [],
  });
  return { ...dados, hoje, mes, resumo, despesaMedia, insights, temDividaCara, metaReserva, trilha };
}
