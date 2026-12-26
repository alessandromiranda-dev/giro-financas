import type { AccountInfo, IPublicClientApplication } from '@azure/msal-browser';
import { plataforma } from '../plataforma';
import { NOME_ARQUIVO, PrecisaEntrar, type Conector } from './conector';

/**
 * OneDrive: o Giro guarda um único arquivo na "pasta do app" (Apps/Giro), com a permissão
 * `Files.ReadWrite.AppFolder`, que só deixa o app mexer na pasta dele. O login usa a MSAL
 * (biblioteca da Microsoft), que guarda a sessão no aparelho e renova o acesso sozinha.
 */

const ESCOPOS = ['Files.ReadWrite.AppFolder', 'User.Read'];
const GRAPH = 'https://graph.microsoft.com/v1.0';
const ARQUIVO = `/me/drive/special/approot:/${NOME_ARQUIVO}:`;

/** ID do aplicativo registrado no Microsoft Entra (portal.azure.com). Público, não é segredo. */
const CLIENT_ID_GIRO = '';
const clientId = () =>
  import.meta.env.VITE_MICROSOFT_CLIENT_ID || localStorage.getItem('giro-microsoft-client-id') || CLIENT_ID_GIRO;

let app: Promise<IPublicClientApplication> | null = null;
function msal() {
  app ??= import('@azure/msal-browser').then(async ({ createStandardPublicClientApplication }) => {
    const pca = await createStandardPublicClientApplication({
      auth: {
        clientId: clientId(),
        // contas pessoais (Outlook/Hotmail) e de trabalho ou escola
        authority: 'https://login.microsoftonline.com/common',
        redirectUri: new URL('auth-microsoft.html', location.origin + import.meta.env.BASE_URL).href,
      },
      cache: { cacheLocation: 'localStorage' },
    });
    return pca;
  }).catch((e) => { app = null; throw e; });
  return app;
}

const conta = (pca: IPublicClientApplication): AccountInfo | null => pca.getAllAccounts()[0] ?? null;
const MARCA = 'giro-microsoft-conectado';

async function token(interativo: boolean): Promise<string> {
  const pca = await msal();
  const account = conta(pca);
  if (account) {
    try {
      return (await pca.acquireTokenSilent({ scopes: ESCOPOS, account })).accessToken;
    } catch {
      if (!interativo) throw new PrecisaEntrar();
    }
  }
  if (!interativo) throw new PrecisaEntrar();
  try {
    const r = await pca.acquireTokenPopup({ scopes: ESCOPOS, prompt: 'select_account' });
    pca.setActiveAccount(r.account);
    localStorage.setItem(MARCA, '1');
    return r.accessToken;
  } catch (e) {
    const codigo = (e as { errorCode?: string }).errorCode ?? '';
    if (codigo === 'user_cancelled') throw new Error('A janela da Microsoft foi fechada.');
    if (codigo === 'popup_window_error' || codigo === 'empty_window_error') throw new Error('O navegador bloqueou a janela da Microsoft. Libere os pop-ups e tente de novo.');
    throw new Error('A Microsoft não liberou o acesso.');
  }
}

async function chamar(caminho: string, init: RequestInit = {}, permitir404 = false): Promise<Response | null> {
  const t = await token(false);
  const r = await fetch(GRAPH + caminho, { ...init, headers: { ...init.headers, Authorization: `Bearer ${t}` } });
  if (r.status === 401) throw new PrecisaEntrar();
  if (r.status === 404 && permitir404) return null;
  if (!r.ok) throw new Error(`OneDrive respondeu ${r.status}.`);
  return r;
}

export const microsoft: Conector = {
  id: 'microsoft',
  nome: 'OneDrive',
  configurado: () => !!clientId(),
  // o login da Microsoft abre numa janela pop-up, que o app Android (WebView) não abre
  disponivelAqui: () => (plataforma() === 'navegador' || plataforma() === 'pwa') && location.protocol !== 'file:',
  conectado: () => localStorage.getItem(MARCA) === '1',
  async entrar(interativo) {
    await token(interativo);
  },
  async sair() {
    localStorage.removeItem(MARCA);
    try {
      const pca = await msal();
      // limpa a sessão só neste aparelho, sem deslogar a pessoa da Microsoft
      await pca.clearCache();
    } catch { /* sem rede ou sem cadastro: nada a limpar */ }
  },
  async conta() {
    try {
      const pca = await msal();
      return conta(pca)?.username;
    } catch {
      return undefined;
    }
  },
  async baixar() {
    const r = await chamar(`${ARQUIVO}/content`, {}, true);
    return r ? r.text() : null;
  },
  async enviar(conteudo) {
    await chamar(`${ARQUIVO}/content`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: conteudo });
  },
};
