import { describe, expect, it } from 'vitest';
import { mexeNoSaldo, resumirContas, saldoAtual } from './contas';
import type { Conta, Lancamento } from './tipos';

const em = new Date(2026, 11, 10, 12, 0).getTime(); // 10/12/2026, meio-dia
const banco: Conta = { uid: 'b', nome: 'Banco', tipo: 'conta', saldo: 1000, em };
const lanc = (p: Partial<Lancamento>): Lancamento => ({ tipo: 'despesa', descricao: 'x', valor: 100, data: '2026-12-11', categoria: 'Outros', recorrente: false, conta: 'b', lancadoEm: em + 1, ...p });

describe('saldo das contas', () => {
  it('desconta despesas e soma receitas lançadas depois do saldo informado', () => {
    expect(saldoAtual(banco, [lanc({}), lanc({ tipo: 'receita', valor: 250.1 })], '2026-12-12')).toBe(1150.1);
  });
  it('ignora o que é de antes do saldo, mesmo se foi lançado hoje', () => {
    expect(mexeNoSaldo(banco, lanc({ data: '2026-12-09', lancadoEm: em + 999 }), '2026-12-12')).toBe(false);
  });
  it('no mesmo dia, vale só o que foi lançado depois de informar o saldo', () => {
    expect(mexeNoSaldo(banco, lanc({ data: '2026-12-10', lancadoEm: em - 1 }), '2026-12-10')).toBe(false);
    expect(mexeNoSaldo(banco, lanc({ data: '2026-12-10', lancadoEm: em + 1 }), '2026-12-10')).toBe(true);
    expect(mexeNoSaldo(banco, lanc({ data: '2026-12-10', lancadoEm: undefined }), '2026-12-10')).toBe(false);
  });
  it('lançamento futuro só entra quando o dia chega', () => {
    const futuro = lanc({ data: '2026-12-20' });
    expect(saldoAtual(banco, [futuro], '2026-12-19')).toBe(1000);
    expect(saldoAtual(banco, [futuro], '2026-12-20')).toBe(900);
  });
  it('lançamento sem conta ou de outra conta não mexe no saldo', () => {
    expect(saldoAtual(banco, [lanc({ conta: undefined }), lanc({ conta: 'outra' })], '2026-12-12')).toBe(1000);
  });
  it('separa o disponível do guardado e desconta conta negativa', () => {
    const r = resumirContas([banco, { ...banco, uid: 'n', saldo: -50.5 }, { ...banco, uid: 'c', tipo: 'dinheiro', saldo: 90 }, { ...banco, uid: 'p', tipo: 'guardado', saldo: 500 }], [], '2026-12-12');
    expect(r.disponivel).toBe(1039.5);
    expect(r.guardado).toBe(500);
  });
  it('não acumula erro de centavos', () => {
    expect(saldoAtual({ ...banco, saldo: 0.3 }, [lanc({ valor: 0.1 }), lanc({ valor: 0.2 })], '2026-12-12')).toBe(0);
  });
});
