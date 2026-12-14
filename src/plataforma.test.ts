import { afterEach, describe, expect, it, vi } from 'vitest';

// Simula o ambiente de cada plataforma: o que o Capacitor informa e se o site está instalado.
async function carregar(nativa: string, instalado = false) {
  vi.resetModules();
  vi.doMock('@capacitor/core', () => ({
    Capacitor: { getPlatform: () => nativa, isNativePlatform: () => nativa !== 'web' },
  }));
  vi.stubGlobal('window', { matchMedia: () => ({ matches: instalado }) });
  vi.stubGlobal('navigator', {});
  return import('./plataforma');
}

afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock('@capacitor/core'); });

describe('plataforma', () => {
  it('reconhece navegador, app instalado (PWA) e Android', async () => {
    expect((await carregar('web')).plataforma()).toBe('navegador');
    expect((await carregar('web', true)).plataforma()).toBe('pwa');
    const android = await carregar('android');
    expect(android.plataforma()).toBe('android');
    expect(android.ehNativo()).toBe(true);
  });

  it('já sabe reconhecer o iOS, para quando houver o app', async () => {
    expect((await carregar('ios')).plataforma()).toBe('ios');
  });

  it('toda plataforma tem nome e recursos descritos', async () => {
    const { NOME_PLATAFORMA, RECURSOS } = await carregar('web');
    for (const p of ['android', 'ios', 'pwa', 'navegador'] as const) {
      expect(NOME_PLATAFORMA[p]).toBeTruthy();
      expect(RECURSOS[p].ondeFicamOsDados).toBeTruthy();
      expect(RECURSOS[p].comoAtualiza).toBeTruthy();
    }
    // só o navegador pode prometer proteger o armazenamento; no app nativo a pergunta não faz sentido
    expect(RECURSOS.android.armazenamentoPersistente).toBe(false);
    expect(RECURSOS.navegador.armazenamentoPersistente).toBe(true);
  });
});
