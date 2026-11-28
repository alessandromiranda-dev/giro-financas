import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, exportarBackup, importarBackup } from './db';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('backup', () => {
  it('exporta e importa tudo, inclusive metas', async () => {
    await db.lancamentos.add({ tipo: 'receita', descricao: 'Salário', valor: 3000, data: '2026-11-05', categoria: 'Salário', recorrente: true });
    await db.metas.add({ nome: 'Viagem', icone: '✈️', valorAlvo: 5000, prazo: '2027-12-01', aportes: [{ data: '2026-11-10', valor: 300 }], criadaEm: '2026-11-10' });
    const json = await exportarBackup();
    expect(JSON.parse(json).versao).toBe(2);

    await Promise.all(db.tables.map((t) => t.clear()));
    await importarBackup(json);
    expect(await db.lancamentos.count()).toBe(1);
    const [meta] = await db.metas.toArray();
    expect(meta.nome).toBe('Viagem');
    expect(meta.aportes).toEqual([{ data: '2026-11-10', valor: 300 }]);
  });

  it('aceita backup antigo (versão 1, sem metas) e limpa as metas atuais', async () => {
    await db.metas.add({ nome: 'Antiga', icone: '🎯', valorAlvo: 10, aportes: [], criadaEm: '2026-01-01' });
    const antigo = { versao: 1, lancamentos: [], dividas: [{ credor: 'Banco', tipo: 'outros', saldo: 100, jurosMensal: 2, parcelaMinima: 10, emAtraso: false }], pendencias: [], config: [] };
    await importarBackup(JSON.stringify(antigo));
    expect(await db.dividas.count()).toBe(1);
    expect(await db.metas.count()).toBe(0);
  });

  it('recusa arquivo de outra versão', async () => {
    await expect(importarBackup(JSON.stringify({ versao: 99 }))).rejects.toThrow('Arquivo de backup inválido');
  });
});
