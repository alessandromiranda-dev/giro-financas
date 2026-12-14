import { describe, expect, it } from 'vitest';
import { abrirBackup, conferirPin, ehBackupProtegido, esperaAposErros, guardarPin, protegerBackup, validarPin } from './cripto';

describe('PIN', () => {
  it('guarda só o resumo e confere o PIN certo', async () => {
    const g = await guardarPin('4829');
    expect(JSON.stringify(g)).not.toContain('4829');
    expect(await conferirPin('4829', g)).toBe(true);
    expect(await conferirPin('4828', g)).toBe(false);
  });

  it('o mesmo PIN gera resumos diferentes (sal aleatório)', async () => {
    const [a, b] = await Promise.all([guardarPin('4829'), guardarPin('4829')]);
    expect(a.hash).not.toBe(b.hash);
  });

  it('recusa PIN fraco ou fora do formato', () => {
    expect(validarPin('12')).toBeTruthy();
    expect(validarPin('12a4')).toBeTruthy();
    expect(validarPin('0000')).toBeTruthy();
    expect(validarPin('1234')).toBeTruthy();
    expect(validarPin('9876')).toBeTruthy();
    expect(validarPin('4829')).toBeNull();
    expect(validarPin('20481937')).toBeNull();
  });

  it('espera cresce depois de 5 erros e tem limite', () => {
    expect(esperaAposErros(4)).toBe(0);
    expect(esperaAposErros(5)).toBe(30_000);
    expect(esperaAposErros(6)).toBe(60_000);
    expect(esperaAposErros(50)).toBe(3_600_000);
  });
});

describe('backup com senha', () => {
  const original = JSON.stringify({ versao: 2, lancamentos: [{ descricao: 'Salário', valor: 3500 }] });

  it('protege e abre com a senha certa', async () => {
    const protegido = await protegerBackup(original, 'minha senha forte');
    expect(ehBackupProtegido(protegido)).toBe(true);
    expect(protegido).not.toContain('Salário');
    expect(await abrirBackup(protegido, 'minha senha forte')).toBe(original);
  });

  it('senha errada não abre', async () => {
    const protegido = await protegerBackup(original, 'certa');
    await expect(abrirBackup(protegido, 'errada')).rejects.toThrow('Senha errada');
  });

  it('arquivo alterado não abre (AES-GCM detecta)', async () => {
    const b = JSON.parse(await protegerBackup(original, 'certa'));
    b.dados = b.dados.slice(0, -4) + (b.dados.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    await expect(abrirBackup(JSON.stringify(b), 'certa')).rejects.toThrow();
  });

  it('funciona com backup grande (milhares de lançamentos)', async () => {
    const grande = JSON.stringify({ lancamentos: Array.from({ length: 20000 }, (_, i) => ({ id: i, descricao: `Compra ${i}`, valor: i })) });
    expect(await abrirBackup(await protegerBackup(grande, 'x'), 'x')).toBe(grande);
  });

  it('backup comum não é confundido com protegido', () => {
    expect(ehBackupProtegido(original)).toBe(false);
    expect(ehBackupProtegido('não é json')).toBe(false);
  });
});

describe('arquivo da nuvem', () => {
  it('fecha compactado e criptografado e abre com a mesma senha', async () => {
    const { derivarChaveNuvem, fecharNuvem, abrirNuvem, lerCabecalhoNuvem, novoSal, ITERACOES_NUVEM } = await import('./cripto');
    const cab = { sal: novoSal(), iteracoes: ITERACOES_NUVEM };
    const texto = JSON.stringify({ lancamentos: Array.from({ length: 500 }, (_, i) => ({ uid: `u${i}`, descricao: 'Mercado', valor: i })) });
    const arquivo = await fecharNuvem(texto, await derivarChaveNuvem('senha da nuvem', cab), cab);
    expect(arquivo).not.toContain('Mercado');
    expect(arquivo.length).toBeLessThan(texto.length); // gzip compensa a base64
    // outro aparelho: lê o sal do arquivo e deriva a mesma chave pela senha
    const chave2 = await derivarChaveNuvem('senha da nuvem', lerCabecalhoNuvem(arquivo));
    expect(await abrirNuvem(arquivo, chave2)).toBe(texto);
    await expect(abrirNuvem(arquivo, await derivarChaveNuvem('outra', cab))).rejects.toThrow('Senha da nuvem errada');
  });
});
