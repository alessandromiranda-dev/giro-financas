import { beforeEach, describe, expect, it, vi } from 'vitest';

// Teste do conector do OneDrive sem internet: a MSAL e a API do Graph são simuladas.
const msal = {
  contas: [] as { username: string }[],
  silencioso: vi.fn(),
  popup: vi.fn(),
  limpo: vi.fn(),
};
vi.mock('@azure/msal-browser', () => ({
  createStandardPublicClientApplication: vi.fn(async () => ({
    getAllAccounts: () => msal.contas,
    acquireTokenSilent: msal.silencioso,
    acquireTokenPopup: msal.popup,
    setActiveAccount: () => undefined,
    clearCache: msal.limpo,
  })),
}));
vi.mock('../plataforma', () => ({ plataforma: () => 'navegador' }));

const guardado = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => guardado.get(k) ?? null,
  setItem: (k: string, v: string) => void guardado.set(k, v),
  removeItem: (k: string) => void guardado.delete(k),
} as Storage;
globalThis.location = { origin: 'https://exemplo.github.io' } as Location;

const drive = new Map<string, string>();
const chamadas: string[] = [];
globalThis.fetch = vi.fn(async (url: string, init: RequestInit = {}) => {
  const metodo = init.method ?? 'GET';
  chamadas.push(`${metodo} ${url}`);
  if ((init.headers as Record<string, string>).Authorization !== 'Bearer tk') return new Response('', { status: 401 });
  const caminho = url.replace('https://graph.microsoft.com/v1.0', '');
  if (metodo === 'PUT') { drive.set(caminho, String(init.body)); return new Response('{}', { status: 201 }); }
  return drive.has(caminho) ? new Response(drive.get(caminho)) : new Response('', { status: 404 });
}) as typeof fetch;

const { microsoft } = await import('./microsoft');
const { PrecisaEntrar } = await import('./conector');

describe('conector OneDrive', () => {
  beforeEach(() => {
    guardado.clear(); drive.clear(); chamadas.length = 0; msal.contas = [];
    msal.silencioso.mockReset(); msal.popup.mockReset(); msal.limpo.mockReset();
    guardado.set('giro-microsoft-client-id', 'id-teste');
  });

  it('sem ID do app fica "em breve"', () => {
    guardado.clear();
    expect(microsoft.configurado()).toBe(false);
  });

  it('sem conta, a sincronização automática pede para entrar (não abre janela)', async () => {
    await expect(microsoft.entrar(false)).rejects.toBeInstanceOf(PrecisaEntrar);
    expect(msal.popup).not.toHaveBeenCalled();
  });

  it('entra pela janela, envia e baixa o arquivo da pasta do app', async () => {
    msal.popup.mockImplementation(async () => { msal.contas = [{ username: 'ana@outlook.com' }]; return { accessToken: 'tk', account: msal.contas[0] }; });
    msal.silencioso.mockResolvedValue({ accessToken: 'tk' });
    await microsoft.entrar(true);
    expect(microsoft.conectado()).toBe(true);
    expect(await microsoft.conta()).toBe('ana@outlook.com');
    expect(await microsoft.baixar()).toBeNull();
    await microsoft.enviar('{"giro":1}');
    expect(chamadas).toContain('PUT https://graph.microsoft.com/v1.0/me/drive/special/approot:/giro.dados:/content');
    expect(await microsoft.baixar()).toBe('{"giro":1}');
  });

  it('acesso vencido sem renovação vira PrecisaEntrar', async () => {
    msal.contas = [{ username: 'ana@outlook.com' }];
    msal.silencioso.mockRejectedValue(new Error('interaction_required'));
    await expect(microsoft.baixar()).rejects.toBeInstanceOf(PrecisaEntrar);
  });

  it('janela fechada mostra mensagem clara', async () => {
    msal.popup.mockRejectedValue(Object.assign(new Error('x'), { errorCode: 'user_cancelled' }));
    await expect(microsoft.entrar(true)).rejects.toThrow('A janela da Microsoft foi fechada.');
  });

  it('sair limpa a sessão só no aparelho', async () => {
    guardado.set('giro-microsoft-conectado', '1');
    await microsoft.sair();
    expect(microsoft.conectado()).toBe(false);
    expect(msal.limpo).toHaveBeenCalled();
  });
});
