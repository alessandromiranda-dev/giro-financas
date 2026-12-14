/**
 * Regras da sincronização entre aparelhos (lógica pura, sem rede nem banco).
 *
 * Cada registro tem um `uid` (igual em todos os aparelhos) e `atualizadoEm` (quando mudou por último).
 * O arquivo na nuvem é uma "foto" de todos os registros e das exclusões. Para sincronizar,
 * o aparelho junta a foto dele com a da nuvem: em cada registro vence a mudança mais recente,
 * e uma exclusão vence se aconteceu depois da última mudança do registro.
 */

export const TABELAS_SINCRONIZADAS = ['lancamentos', 'dividas', 'pendencias', 'metas', 'config'] as const;
export type TabelaSincronizada = (typeof TABELAS_SINCRONIZADAS)[number];

export interface Registro {
  uid: string;
  atualizadoEm: number;
  [campo: string]: unknown;
}

export interface Exclusao {
  uid: string;
  tabela: TabelaSincronizada;
  em: number;
}

export interface Foto {
  versao: 1;
  geradaEm: number;
  tabelas: Record<TabelaSincronizada, Registro[]>;
  excluidos: Exclusao[];
}

/** Exclusões mais antigas que isso são esquecidas (todos os aparelhos já tiveram tempo de ver). */
export const GUARDAR_EXCLUSOES_POR = 400 * 24 * 60 * 60 * 1000;

export const fotoVazia = (agora = Date.now()): Foto => ({
  versao: 1,
  geradaEm: agora,
  tabelas: { lancamentos: [], dividas: [], pendencias: [], metas: [], config: [] },
  excluidos: [],
});

/** Tira o id local (cada aparelho numera do seu jeito); o que identifica o registro é o uid. */
export function semIdLocal<T extends { id?: number }>(r: T): Omit<T, 'id'> {
  const { id: _id, ...resto } = r;
  return resto;
}

export function mesclar(a: Foto, b: Foto, agora = Date.now()): Foto {
  // exclusões: fica a mais recente de cada uid, menos as muito antigas
  const exclusoes = new Map<string, Exclusao>();
  for (const e of [...a.excluidos, ...b.excluidos]) {
    if (agora - e.em > GUARDAR_EXCLUSOES_POR) continue;
    const atual = exclusoes.get(e.uid);
    if (!atual || e.em > atual.em) exclusoes.set(e.uid, e);
  }

  const tabelas = {} as Foto['tabelas'];
  for (const t of TABELAS_SINCRONIZADAS) {
    const porUid = new Map<string, Registro>();
    for (const r of [...(a.tabelas[t] ?? []), ...(b.tabelas[t] ?? [])]) {
      const atual = porUid.get(r.uid);
      if (!atual || r.atualizadoEm > atual.atualizadoEm) porUid.set(r.uid, r);
    }
    tabelas[t] = [...porUid.values()]
      .filter((r) => {
        const ex = exclusoes.get(r.uid);
        return !ex || ex.em < r.atualizadoEm; // editado depois de excluído em outro aparelho: volta
      })
      .sort(porUidOrdem); // ordem fixa: a mesma foto gera sempre o mesmo arquivo
  }

  // exclusão que perdeu para uma edição mais nova não precisa mais ficar guardada
  const vivos = new Set(TABELAS_SINCRONIZADAS.flatMap((t) => tabelas[t].map((r) => r.uid)));
  return {
    versao: 1,
    geradaEm: agora,
    tabelas,
    excluidos: [...exclusoes.values()].filter((e) => !vivos.has(e.uid)).sort(porUidOrdem),
  };
}

const porUidOrdem = (a: { uid: string }, b: { uid: string }) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0);

/** Duas fotos com o mesmo conteúdo (ignora a hora em que foram geradas). */
export const mesmoConteudo = (a: Foto, b: Foto) =>
  JSON.stringify({ ...a, geradaEm: 0 }) === JSON.stringify({ ...b, geradaEm: 0 });

/** O que muda no aparelho para ficar igual à foto mesclada. */
export interface Diferenca {
  gravar: Record<TabelaSincronizada, Registro[]>;
  apagar: Record<TabelaSincronizada, string[]>;
}

export function diferenca(local: Foto, mesclada: Foto): Diferenca {
  const gravar = {} as Diferenca['gravar'];
  const apagar = {} as Diferenca['apagar'];
  for (const t of TABELAS_SINCRONIZADAS) {
    const meus = new Map(local.tabelas[t].map((r) => [r.uid, r]));
    const finais = new Set(mesclada.tabelas[t].map((r) => r.uid));
    gravar[t] = mesclada.tabelas[t].filter((r) => {
      const meu = meus.get(r.uid);
      return !meu || meu.atualizadoEm < r.atualizadoEm;
    });
    apagar[t] = [...meus.keys()].filter((uid) => !finais.has(uid));
  }
  return { gravar, apagar };
}

/** Confere se um texto é uma foto válida (vinda da nuvem, depois de aberta). */
export function lerFoto(texto: string): Foto {
  const f = JSON.parse(texto) as Foto;
  if (f?.versao !== 1 || typeof f.tabelas !== 'object' || !Array.isArray(f.excluidos)) throw new Error('Arquivo da nuvem inválido');
  const base = fotoVazia(f.geradaEm);
  return { ...base, ...f, tabelas: { ...base.tabelas, ...f.tabelas } };
}
