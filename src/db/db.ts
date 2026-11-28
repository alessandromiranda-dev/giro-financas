import Dexie, { type Table } from 'dexie';
import type { Configuracao, Divida, Lancamento, Pendencia } from '../domain/tipos';

/** Banco local (IndexedDB). Tudo fica no seu navegador, nada vai para servidor. */
class GiroDB extends Dexie {
  lancamentos!: Table<Lancamento, number>;
  dividas!: Table<Divida, number>;
  pendencias!: Table<Pendencia, number>;
  config!: Table<Configuracao, number>;

  constructor() {
    super('giro-financas');
    this.version(1).stores({
      lancamentos: '++id, data, tipo, categoria',
      dividas: '++id, credor',
      pendencias: '++id, orgao, vencimento',
      config: '++id',
    });
  }
}

export const db = new GiroDB();

export const CONFIG_PADRAO: Configuracao = { id: 1, reservaAtual: 0, mesesReserva: 6 };

export async function exportarBackup(): Promise<string> {
  const dados = {
    versao: 1,
    exportadoEm: new Date().toISOString(),
    lancamentos: await db.lancamentos.toArray(),
    dividas: await db.dividas.toArray(),
    pendencias: await db.pendencias.toArray(),
    config: await db.config.toArray(),
  };
  return JSON.stringify(dados, null, 2);
}

export async function importarBackup(json: string) {
  const d = JSON.parse(json);
  if (d.versao !== 1) throw new Error('Arquivo de backup inválido');
  await db.transaction('rw', [db.lancamentos, db.dividas, db.pendencias, db.config], async () => {
    await Promise.all([db.lancamentos.clear(), db.dividas.clear(), db.pendencias.clear(), db.config.clear()]);
    await db.lancamentos.bulkAdd(d.lancamentos ?? []);
    await db.dividas.bulkAdd(d.dividas ?? []);
    await db.pendencias.bulkAdd(d.pendencias ?? []);
    await db.config.bulkAdd(d.config ?? []);
  });
}
