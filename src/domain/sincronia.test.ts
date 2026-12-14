import { describe, expect, it } from 'vitest';
import { diferenca, fotoVazia, lerFoto, mesclar, GUARDAR_EXCLUSOES_POR, type Foto, type Registro } from './sincronia';

const lanc = (uid: string, atualizadoEm: number, descricao = uid): Registro => ({ uid, atualizadoEm, descricao, valor: 10 });
const foto = (lancamentos: Registro[], excluidos: Foto['excluidos'] = []): Foto => ({ ...fotoVazia(0), tabelas: { ...fotoVazia(0).tabelas, lancamentos }, excluidos });
const agora = 1_000_000;

describe('mesclar fotos de dois aparelhos', () => {
  it('junta o que foi criado em cada aparelho', () => {
    const m = mesclar(foto([lanc('a', 1)]), foto([lanc('b', 2)]), agora);
    expect(m.tabelas.lancamentos.map((r) => r.uid).sort()).toEqual(['a', 'b']);
  });

  it('na mesma conta editada nos dois, vence a edição mais recente', () => {
    const m = mesclar(foto([lanc('a', 5, 'celular')]), foto([lanc('a', 9, 'computador')]), agora);
    expect(m.tabelas.lancamentos).toEqual([lanc('a', 9, 'computador')]);
    // a ordem não importa
    expect(mesclar(foto([lanc('a', 9, 'computador')]), foto([lanc('a', 5, 'celular')]), agora).tabelas.lancamentos[0].descricao).toBe('computador');
  });

  it('excluir num aparelho apaga no outro', () => {
    const m = mesclar(foto([lanc('a', 5)]), foto([], [{ uid: 'a', tabela: 'lancamentos', em: 7 }]), agora);
    expect(m.tabelas.lancamentos).toEqual([]);
    expect(m.excluidos).toHaveLength(1);
  });

  it('editado depois de excluído em outro aparelho: a edição vence e o registro volta', () => {
    const m = mesclar(foto([lanc('a', 9)]), foto([], [{ uid: 'a', tabela: 'lancamentos', em: 7 }]), agora);
    expect(m.tabelas.lancamentos.map((r) => r.uid)).toEqual(['a']);
    expect(m.excluidos).toEqual([]);
  });

  it('esquece exclusões muito antigas', () => {
    const m = mesclar(foto([], [{ uid: 'a', tabela: 'lancamentos', em: 1 }]), fotoVazia(0), 1 + GUARDAR_EXCLUSOES_POR + 1);
    expect(m.excluidos).toEqual([]);
  });

  it('mesclar duas vezes dá o mesmo resultado (pode repetir sem medo)', () => {
    const a = foto([lanc('a', 1), lanc('c', 4)]);
    const b = foto([lanc('b', 2)], [{ uid: 'c', tabela: 'lancamentos', em: 6 }]);
    const uma = mesclar(a, b, agora);
    expect(mesclar(uma, b, agora)).toEqual(uma);
  });
});

describe('diferença para aplicar no aparelho', () => {
  it('grava o que é novo ou mais recente e apaga o que sumiu', () => {
    const local = foto([lanc('a', 1), lanc('b', 5), lanc('x', 1)]);
    const mesclada = foto([lanc('a', 3), lanc('b', 5), lanc('c', 2)]);
    const d = diferenca(local, mesclada);
    expect(d.gravar.lancamentos.map((r) => r.uid).sort()).toEqual(['a', 'c']);
    expect(d.apagar.lancamentos).toEqual(['x']);
    expect(d.gravar.metas).toEqual([]);
  });
});

describe('ler a foto da nuvem', () => {
  it('aceita foto sem alguma tabela (versões futuras ou antigas)', () => {
    const f = lerFoto(JSON.stringify({ versao: 1, geradaEm: 1, tabelas: { lancamentos: [lanc('a', 1)] }, excluidos: [] }));
    expect(f.tabelas.metas).toEqual([]);
    expect(f.tabelas.lancamentos).toHaveLength(1);
  });

  it('recusa arquivo estranho', () => {
    expect(() => lerFoto('{"oi":1}')).toThrow();
  });
});
