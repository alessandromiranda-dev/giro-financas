import { useCallback, useEffect, useState } from 'react';
import { lerCotacoes, lerSerieBcb, type ResultadoCotacao, type Taxas } from '../domain/mercado';
import { TICKERS_SEM_CHAVE } from '../content/trilha';

// Busca dados de mercado direto do navegador (as duas APIs liberam CORS) e guarda no aparelho,
// para o app continuar mostrando o último valor quando estiver offline.

const BCB = (serie: number) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados/ultimos/1?formato=json`;
const SERIES = { selic: 432, cdi: 4389, ipca: 13522 };
const CHAVE_TAXAS = 'giro-taxas';
const CHAVE_COTACOES = 'giro-cotacoes';
const CHAVE_TOKEN = 'giro-brapi-token';
const VALIDADE_TAXAS = 6 * 60 * 60 * 1000;
const VALIDADE_COTACOES = 15 * 60 * 1000;

interface Guardado<T> { em: number; dados: T }

function lerCache<T>(chave: string): Guardado<T> | null {
  try {
    const v = localStorage.getItem(chave);
    return v ? (JSON.parse(v) as Guardado<T>) : null;
  } catch {
    return null;
  }
}
const salvarCache = <T,>(chave: string, dados: T) => localStorage.setItem(chave, JSON.stringify({ em: Date.now(), dados }));

async function buscarJson(url: string): Promise<{ status: number; json: unknown }> {
  const r = await fetch(url);
  return { status: r.status, json: await r.json().catch(() => null) };
}

async function buscarTaxas(): Promise<Taxas> {
  const [selic, cdi, ipca] = await Promise.all(
    [SERIES.selic, SERIES.cdi, SERIES.ipca].map(async (s) => {
      const { status, json } = await buscarJson(BCB(s));
      if (status !== 200) throw new Error(`Banco Central respondeu ${status}`);
      return lerSerieBcb(json);
    }),
  );
  const hoje = new Date().toISOString().slice(0, 10);
  // a meta Selic vem com a data da próxima reunião; usamos a do CDI como referência
  return { selic: selic.valor, cdi: cdi.valor, ipca: ipca.valor, data: cdi.data <= hoje ? cdi.data : hoje };
}

/** Selic, CDI e IPCA do Banco Central. Usa o que está guardado se for recente ou se estiver offline. */
export function useTaxas() {
  const [cache, setCache] = useState(() => lerCache<Taxas>(CHAVE_TAXAS));
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  const atualizar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const t = await buscarTaxas();
      salvarCache(CHAVE_TAXAS, t);
      setCache(lerCache<Taxas>(CHAVE_TAXAS));
    } catch {
      setErro(navigator.onLine ? 'Não foi possível buscar as taxas agora.' : 'Sem internet: mostrando as últimas taxas guardadas.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    if (!cache || Date.now() - cache.em > VALIDADE_TAXAS) atualizar();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { taxas: cache?.dados ?? null, atualizadoEm: cache?.em ?? null, carregando, erro, atualizar };
}

/** Chave da brapi.dev guardada só neste aparelho (não vai para o backup). */
export function useTokenBrapi(): [string, (t: string) => void] {
  const [token, setToken] = useState(() => localStorage.getItem(CHAVE_TOKEN) ?? '');
  const salvar = (t: string) => {
    const limpo = t.trim();
    if (limpo) localStorage.setItem(CHAVE_TOKEN, limpo);
    else localStorage.removeItem(CHAVE_TOKEN);
    localStorage.removeItem(CHAVE_COTACOES);
    setToken(limpo);
  };
  return [token, salvar];
}

async function buscarCotacao(ticker: string, token: string): Promise<ResultadoCotacao> {
  if (!token && !TICKERS_SEM_CHAVE.includes(ticker)) return { ticker, erro: 'sem_chave' };
  try {
    const url = `https://brapi.dev/api/quote/${ticker}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    const { status, json } = await buscarJson(url);
    if (status === 401 || status === 403) return { ticker, erro: token ? 'chave_invalida' : 'sem_chave' };
    const [c] = lerCotacoes(json);
    return c ?? { ticker, erro: 'falhou' };
  } catch {
    return { ticker, erro: 'falhou' };
  }
}

/** Cotações dos papéis pedidos (uma consulta por papel, como o plano gratuito exige). */
export function useCotacoes(tickers: string[], token: string, ativo: boolean) {
  const chave = tickers.join(',');
  const [resultado, setResultado] = useState<Record<string, ResultadoCotacao>>({});
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!ativo || tickers.length === 0) return;
    const guardado = lerCache<Record<string, ResultadoCotacao>>(CHAVE_COTACOES);
    const recente = guardado && Date.now() - guardado.em < VALIDADE_COTACOES ? guardado.dados : {};
    const faltam = tickers.filter((t) => !recente[t] || 'erro' in recente[t]);
    setResultado(recente);
    if (faltam.length === 0) return;
    let cancelado = false;
    setCarregando(true);
    Promise.all(faltam.map((t) => buscarCotacao(t, token))).then((novos) => {
      if (cancelado) return;
      const todos = { ...(lerCache<Record<string, ResultadoCotacao>>(CHAVE_COTACOES)?.dados ?? {}), ...recente };
      for (const n of novos) {
        // offline: mantém o último preço guardado em vez de mostrar erro
        if ('erro' in n && n.erro === 'falhou' && todos[n.ticker] && !('erro' in todos[n.ticker])) continue;
        todos[n.ticker] = n;
      }
      salvarCache(CHAVE_COTACOES, todos);
      setResultado(todos);
      setCarregando(false);
    });
    return () => { cancelado = true; };
  }, [chave, token, ativo]); // eslint-disable-line react-hooks/exhaustive-deps

  return { cotacoes: resultado, carregando };
}
