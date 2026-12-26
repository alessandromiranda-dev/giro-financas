import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, importarBackup } from './db/db';
import { receberFoto, receberTexto } from './entrada';
import { fotoVazia, type Foto } from './domain/sincronia';

const divida = (saldo: number, em: number) => ({ uid: 'd1', atualizadoEm: em, credor: 'Banco', tipo: 'outros', saldo, jurosMensal: 0, parcelaMinima: 10, emAtraso: false });
const foto = (dividas: ReturnType<typeof divida>[], excluidos: Foto['excluidos'] = []): Foto => {
  const f = fotoVazia(1);
  return { ...f, tabelas: { ...f.tabelas, dividas }, excluidos };
};

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); await db.excluidos.clear(); });

describe('dados.js da pasta do computador', () => {
  it('grava o que é novo e não duplica ao abrir de novo', async () => {
    expect(await receberFoto(foto([divida(100, 10)]))).toBe(true);
    expect(await receberFoto(foto([divida(100, 10)]))).toBe(false);
    expect(await db.dividas.count()).toBe(1);
  });

  it('mantém o que a pessoa lançou ou mudou no app depois', async () => {
    await receberFoto(foto([divida(100, 10)]));
    const d = await db.dividas.toCollection().first();
    await db.dividas.update(d!.id!, { saldo: 40 });
    await db.dividas.add({ credor: 'Minha', tipo: 'outros', saldo: 5, jurosMensal: 0, parcelaMinima: 5, emAtraso: false });
    await receberFoto(foto([divida(100, 10)]));
    expect((await db.dividas.toArray()).map((x) => x.saldo).sort()).toEqual([40, 5].sort());
  });

  it('atualiza com uma versão mais nova e apaga o que foi excluído', async () => {
    await receberFoto(foto([divida(100, 10)]));
    await receberFoto(foto([divida(70, 20)]));
    expect((await db.dividas.toArray())[0].saldo).toBe(70);
    await receberFoto(foto([], [{ uid: 'd1', tabela: 'dividas', em: Date.now() }]));
    expect(await db.dividas.count()).toBe(0);
  });

  it('recusa arquivo inválido sem mexer nos dados', async () => {
    await receberFoto(foto([divida(100, 10)]));
    await expect(receberFoto({ oi: 1 })).rejects.toThrow();
    expect(await db.dividas.count()).toBe(1);
  });

  it('não confunde arquivo de dados com backup', async () => {
    await receberTexto(JSON.stringify(foto([divida(100, 10)])));
    await expect(importarBackup(JSON.stringify(foto([])))).rejects.toThrow('não de backup');
    await expect(receberTexto(JSON.stringify({ versao: 2, dividas: [] }))).rejects.toThrow('Importar backup');
    expect(await db.dividas.count()).toBe(1);
  });
});
