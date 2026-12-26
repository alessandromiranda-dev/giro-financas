import Dexie, { type Table } from 'dexie';
import type { Configuracao, Divida, Lancamento, Meta, Pendencia } from '../domain/tipos';
import { fotoVazia, TABELAS_SINCRONIZADAS, type Exclusao, type Foto, type Registro } from '../domain/sincronia';

/** Chaves e estado da sincronização guardados só neste aparelho (fora do backup). */
export interface ItemLocal { nome: string; valor: unknown }

const novoUid = () => crypto.randomUUID();

/** Banco local (IndexedDB). Tudo fica no seu navegador, nada vai para servidor. */
class GiroDB extends Dexie {
  lancamentos!: Table<Lancamento, number>;
  dividas!: Table<Divida, number>;
  pendencias!: Table<Pendencia, number>;
  config!: Table<Configuracao, number>;
  metas!: Table<Meta, number>;
  excluidos!: Table<Exclusao, string>;
  local!: Table<ItemLocal, string>;

  constructor() {
    super('giro-financas');
    this.version(1).stores({
      lancamentos: '++id, data, tipo, categoria',
      dividas: '++id, credor',
      pendencias: '++id, orgao, vencimento',
      config: '++id',
    });
    // versão 2: metas de economia (os dados da versão 1 continuam como estão)
    this.version(2).stores({ metas: '++id' });
    // versão 3: sincronização entre aparelhos. Cada registro ganha um uid (igual em todos os aparelhos)
    // e a hora da última mudança; exclusões ficam anotadas para apagar nos outros aparelhos.
    this.version(3)
      .stores({
        lancamentos: '++id, data, tipo, categoria, &uid',
        dividas: '++id, credor, &uid',
        pendencias: '++id, orgao, vencimento, &uid',
        config: '++id, &uid',
        metas: '++id, &uid',
        excluidos: 'uid',
        local: 'nome',
      })
      .upgrade(async (tx) => {
        const agora = Date.now();
        for (const t of TABELAS_SINCRONIZADAS) {
          await tx.table(t).toCollection().modify((r: Partial<Registro>) => {
            // a configuração é uma só: o mesmo uid em todos os aparelhos
            r.uid ??= t === 'config' ? 'config' : novoUid();
            r.atualizadoEm ??= agora;
          });
        }
      });

    for (const t of TABELAS_SINCRONIZADAS) {
      const tabela = this.table(t);
      tabela.hook('creating', (_id, obj: Partial<Registro>) => {
        // registro novo ganha uid novo, mesmo se for cópia de outro (ex.: recorrentes do mês passado).
        // Só mantém o uid ao gravar o que veio da nuvem ou ao restaurar um backup.
        if (t === 'config') obj.uid = 'config';
        else if (!(aplicandoNuvem || restaurando) || !obj.uid) obj.uid = novoUid();
        if (!aplicandoNuvem || obj.atualizadoEm === undefined) obj.atualizadoEm = Date.now();
      });
      tabela.hook('updating', (mudancas: object) => {
        if (aplicandoNuvem) return undefined;
        avisarMudanca();
        return { ...mudancas, atualizadoEm: Date.now() };
      });
      tabela.hook('deleting', (_id, obj: Registro, tx) => {
        if (aplicandoNuvem || !obj?.uid) return;
        const exclusao: Exclusao = { uid: obj.uid, tabela: t, em: Date.now() };
        tx.on('complete', () => { this.excluidos.put(exclusao); avisarMudanca(); });
      });
      tabela.hook('creating', () => { if (!aplicandoNuvem) queueMicrotask(avisarMudanca); });
    }
  }
}

/** Enquanto grava o que veio da nuvem, não marca como mudança nova deste aparelho. */
let aplicandoNuvem = false;
/** Enquanto restaura um backup, mantém os uids do arquivo (para casar com a nuvem). */
let restaurando = false;

export const EVENTO_MUDOU = 'giro-dados-mudaram';
/** Chegaram dados de fora (nuvem ou arquivo). Separado do outro para a nuvem não sincronizar em círculo. */
export const EVENTO_RECEBEU = 'giro-dados-recebidos';
function avisarMudanca() {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_MUDOU));
}

export const db = new GiroDB();

export const CONFIG_PADRAO: Configuracao = { id: 1, reservaAtual: 0, mesesReserva: 6 };

export async function exportarBackup(): Promise<string> {
  const dados = {
    versao: 2,
    exportadoEm: new Date().toISOString(),
    lancamentos: await db.lancamentos.toArray(),
    dividas: await db.dividas.toArray(),
    pendencias: await db.pendencias.toArray(),
    config: await db.config.toArray(),
    metas: await db.metas.toArray(),
  };
  return JSON.stringify(dados, null, 2);
}

export async function importarBackup(json: string) {
  const d = JSON.parse(json);
  // arquivo de dados (foto) não é backup: importar por aqui apagaria tudo
  if (d.tabelas) throw new Error('Este arquivo é de dados, não de backup. Use "Receber dados de um arquivo".');
  // aceita backups antigos (versão 1, sem metas)
  if (d.versao !== 1 && d.versao !== 2) throw new Error('Arquivo de backup inválido');
  const tabelas = [db.lancamentos, db.dividas, db.pendencias, db.config, db.metas];
  restaurando = true;
  try {
    await db.transaction('rw', tabelas, async () => {
      await Promise.all(tabelas.map((t) => t.clear()));
      await db.lancamentos.bulkAdd(d.lancamentos ?? []);
      await db.dividas.bulkAdd(d.dividas ?? []);
      await db.pendencias.bulkAdd(d.pendencias ?? []);
      await db.config.bulkAdd(d.config ?? []);
      await db.metas.bulkAdd(d.metas ?? []);
    });
  } finally {
    restaurando = false;
  }
}

// ---------- Sincronização ----------

/** Foto de tudo o que está neste aparelho, no formato da nuvem. */
export async function fotoLocal(): Promise<Foto> {
  const f = fotoVazia();
  for (const t of TABELAS_SINCRONIZADAS) {
    f.tabelas[t] = (await db.table(t).toArray()).map(({ id: _id, ...r }) => r as Registro);
  }
  f.excluidos = await db.excluidos.toArray();
  return f;
}

/** Grava neste aparelho o que mudou na nuvem (registros novos ou mais recentes e exclusões). */
export async function aplicarNuvem(gravar: Record<string, Registro[]>, apagar: Record<string, string[]>, excluidos: Exclusao[]) {
  const tabelas = [...TABELAS_SINCRONIZADAS.map((t) => db.table(t)), db.excluidos];
  aplicandoNuvem = true;
  try {
    await db.transaction('rw', tabelas, async () => {
      for (const t of TABELAS_SINCRONIZADAS) {
        const tabela = db.table(t);
        for (const r of gravar[t] ?? []) {
          const meu = await tabela.where('uid').equals(r.uid).first();
          if (meu) await tabela.put({ ...r, id: meu.id });
          // a configuração fica sempre no id 1, que é onde o app procura
          else await tabela.add(t === 'config' ? { ...r, id: 1 } : { ...r });
        }
        if (apagar[t]?.length) await tabela.where('uid').anyOf(apagar[t]).delete();
      }
      await db.excluidos.clear();
      await db.excluidos.bulkPut(excluidos);
    });
  } finally {
    aplicandoNuvem = false;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_RECEBEU));
}

export async function lerLocal<T>(nome: string): Promise<T | undefined> {
  return (await db.local.get(nome))?.valor as T | undefined;
}
export const gravarLocal = (nome: string, valor: unknown) => db.local.put({ nome, valor });
export const apagarLocal = (nome: string) => db.local.delete(nome);
