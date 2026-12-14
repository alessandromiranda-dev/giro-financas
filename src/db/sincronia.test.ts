import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { aplicarNuvem, db, fotoLocal } from './db';
import { diferenca, mesclar, type Registro } from '../domain/sincronia';

const novo = { tipo: 'despesa' as const, descricao: 'Mercado', valor: 200, data: '2026-12-01', categoria: 'Alimentação', recorrente: false };
const uidDe = async (id: number) => ((await db.lancamentos.get(id)) as unknown as Registro).uid;

beforeEach(async () => {
  await Promise.all([db.lancamentos.clear(), db.excluidos.clear(), db.config.clear()]);
});

it('cada registro novo ganha uid e hora; editar atualiza a hora', async () => {
  const id = await db.lancamentos.add({ ...novo });
  const antes = (await db.lancamentos.get(id)) as unknown as Registro;
  expect(antes.uid).toMatch(/[0-9a-f-]{36}/);
  await new Promise((r) => setTimeout(r, 5));
  await db.lancamentos.update(id, { valor: 250 });
  const depois = (await db.lancamentos.get(id)) as unknown as Registro;
  expect(depois.uid).toBe(antes.uid);
  expect(depois.atualizadoEm).toBeGreaterThan(antes.atualizadoEm);
});

it('excluir deixa anotado para apagar nos outros aparelhos', async () => {
  const id = await db.lancamentos.add({ ...novo });
  const uid = await uidDe(id);
  await db.lancamentos.delete(id);
  await new Promise((r) => setTimeout(r, 20));
  expect((await db.excluidos.get(uid))?.tabela).toBe('lancamentos');
});

it('aplica o que veio da nuvem sem marcar como mudança deste aparelho', async () => {
  const id = await db.lancamentos.add({ ...novo });
  const uid = await uidDe(id);
  const local = await fotoLocal();
  const nuvem = await fotoLocal();
  nuvem.tabelas.lancamentos = [
    { ...nuvem.tabelas.lancamentos[0], valor: 999, atualizadoEm: 1e15 }, // editado em outro aparelho
    { uid: 'outro', atualizadoEm: 5, ...novo, descricao: 'Do celular' },  // criado em outro aparelho
  ];
  nuvem.tabelas.config = [{ uid: 'config', atualizadoEm: 7, reservaAtual: 3000, mesesReserva: 6 }];
  const m = mesclar(local, nuvem);
  const d = diferenca(local, m);
  await aplicarNuvem(d.gravar, d.apagar, m.excluidos);

  const todos = (await db.lancamentos.toArray()) as unknown as Registro[];
  expect(todos).toHaveLength(2);
  const meu = todos.find((r) => r.uid === uid)!;
  expect(meu.valor).toBe(999);
  expect(meu.atualizadoEm).toBe(1e15); // manteve a hora da nuvem
  expect(todos.find((r) => r.uid === 'outro')?.atualizadoEm).toBe(5);
  expect((await db.config.get(1))?.reservaAtual).toBe(3000); // configuração fica no id 1
});

it('exclusão vinda da nuvem apaga aqui', async () => {
  const id = await db.lancamentos.add({ ...novo });
  const uid = await uidDe(id);
  const local = await fotoLocal();
  const m = mesclar(local, { ...local, tabelas: { ...local.tabelas, lancamentos: [] }, excluidos: [{ uid, tabela: 'lancamentos', em: 1e15 }] });
  const d = diferenca(local, m);
  await aplicarNuvem(d.gravar, d.apagar, m.excluidos);
  expect(await db.lancamentos.count()).toBe(0);
});

it('cópia de um registro (recorrente do mês passado) ganha uid novo', async () => {
  const id = await db.lancamentos.add({ ...novo, recorrente: true });
  const original = (await db.lancamentos.get(id))!;
  const { id: _id, ...copia } = original;
  await db.lancamentos.bulkAdd([{ ...copia, data: '2027-01-01' }]);
  const uids = ((await db.lancamentos.toArray()) as unknown as Registro[]).map((r) => r.uid);
  expect(new Set(uids).size).toBe(2);
});

it('restaurar backup mantém os uids (para casar com a nuvem)', async () => {
  const { exportarBackup, importarBackup } = await import('./db');
  const id = await db.lancamentos.add({ ...novo });
  const uid = await uidDe(id);
  await importarBackup(await exportarBackup());
  expect(((await db.lancamentos.toArray()) as unknown as Registro[])[0].uid).toBe(uid);
});
