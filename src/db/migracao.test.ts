import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { expect, it } from 'vitest';

it('banco da versão 1 abre na versão 2 sem perder dados', async () => {
  // simula quem já usa o app: banco criado com o esquema antigo
  const antigo = new Dexie('giro-financas');
  antigo.version(1).stores({ lancamentos: '++id, data, tipo, categoria', dividas: '++id, credor', pendencias: '++id, orgao, vencimento', config: '++id' });
  await antigo.table('lancamentos').add({ tipo: 'despesa', descricao: 'Mercado', valor: 200, data: '2026-11-09', categoria: 'Alimentação', recorrente: false });
  await antigo.table('config').add({ id: 1, reservaAtual: 1500, mesesReserva: 6 });
  antigo.close();

  const { db } = await import('./db');
  expect(await db.lancamentos.count()).toBe(1);
  expect((await db.config.get(1))?.reservaAtual).toBe(1500);
  expect(await db.metas.count()).toBe(0);
  await db.metas.add({ nome: 'Nova', icone: '🎯', valorAlvo: 100, aportes: [], criadaEm: '2026-11-28' });
  expect(await db.metas.count()).toBe(1);
});

it('na versão 3, os registros antigos ganham uid e hora de atualização', async () => {
  const { db } = await import('./db');
  const l = await db.lancamentos.toCollection().first();
  const c = await db.config.get(1);
  expect(typeof (l as { uid?: string }).uid).toBe('string');
  expect((c as { uid?: string }).uid).toBe('config');
  expect((l as { atualizadoEm?: number }).atualizadoEm).toBeGreaterThan(0);
});
