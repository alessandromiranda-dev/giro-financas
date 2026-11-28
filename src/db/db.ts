import Dexie, { type Table } from 'dexie';
import type { Configuracao, Divida, Lancamento, Meta, Pendencia } from '../domain/tipos';

/** Banco local (IndexedDB). Tudo fica no seu navegador, nada vai para servidor. */
class GiroDB extends Dexie {
  lancamentos!: Table<Lancamento, number>;
  dividas!: Table<Divida, number>;
  pendencias!: Table<Pendencia, number>;
  config!: Table<Configuracao, number>;
  metas!: Table<Meta, number>;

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
  }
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
  // aceita backups antigos (versão 1, sem metas)
  if (d.versao !== 1 && d.versao !== 2) throw new Error('Arquivo de backup inválido');
  const tabelas = [db.lancamentos, db.dividas, db.pendencias, db.config, db.metas];
  await db.transaction('rw', tabelas, async () => {
    await Promise.all(tabelas.map((t) => t.clear()));
    await db.lancamentos.bulkAdd(d.lancamentos ?? []);
    await db.dividas.bulkAdd(d.dividas ?? []);
    await db.pendencias.bulkAdd(d.pendencias ?? []);
    await db.config.bulkAdd(d.config ?? []);
    await db.metas.bulkAdd(d.metas ?? []);
  });
}
