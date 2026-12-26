import { plataforma } from '../plataforma';
import { NOME_ARQUIVO, PrecisaEntrar, type Conector } from './conector';

/**
 * Google Drive: o Giro guarda um único arquivo na "pasta do app" (appDataFolder), que fica escondida
 * no Drive da pessoa e que só o Giro enxerga. Permissão `drive.appdata`, que o Google classifica
 * como não sensível. O login usa o Google Identity Services (token de acesso de 1 hora, sem servidor).
 */

const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.appdata';
const ESCOPOS = `${ESCOPO_DRIVE} openid email`;
const FALTOU_DRIVE = 'Faltou a permissão do Google Drive. Clique em "Sincronizar agora" (ou "Entrar com Google") de novo e marque a caixinha do Drive na janela do Google.';
const CHAVE_TOKEN = 'giro-google-token';
const API = 'https://www.googleapis.com';

interface Token { valor: string; expira: number }

interface ClienteToken { requestAccessToken(opcoes?: { prompt?: string }): void }
interface RespostaToken { access_token?: string; expires_in?: number; error?: string; scope?: string }
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(c: {
            client_id: string; scope: string; prompt?: string;
            callback: (r: RespostaToken) => void; error_callback?: (e: { type: string }) => void;
          }): ClienteToken;
          revoke(token: string, feito?: () => void): void;
        };
      };
    };
  }
}

/** Client ID do projeto no Google Cloud (definido no build pelo GitHub Actions). */
// O ID do cliente OAuth é público (vai no código do site de qualquer jeito); não é segredo.
const CLIENT_ID_GIRO = '513252347524-f52i0n4ukpc1rjsp8bujoqvrdf22tnos.apps.googleusercontent.com';
const clientId = () =>
  import.meta.env.VITE_GOOGLE_CLIENT_ID || localStorage.getItem('giro-google-client-id') || CLIENT_ID_GIRO;

let carregando: Promise<void> | null = null;
function carregarScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  carregando ??= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => { carregando = null; falha(new Error('Não foi possível carregar o login do Google. Confira a internet.')); };
    document.head.appendChild(s);
  });
  return carregando;
}

function lerToken(): Token | null {
  try {
    const t = JSON.parse(localStorage.getItem(CHAVE_TOKEN) ?? 'null') as Token | null;
    return t && t.expira > Date.now() + 60_000 ? t : null;
  } catch {
    return null;
  }
}

async function pedirToken(interativo: boolean): Promise<Token> {
  if (!interativo) throw new PrecisaEntrar();
  await carregarScript();
  return new Promise((ok, falha) => {
    const cliente = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId(),
      scope: ESCOPOS,
      callback: (r) => {
        if (!r.access_token) return falha(new Error(r.error === 'access_denied' ? 'Acesso não autorizado.' : 'O Google não liberou o acesso.'));
        // a janela do Google deixa continuar sem marcar a caixinha do Drive: esse acesso não serve
        if (r.scope && !r.scope.split(' ').includes(ESCOPO_DRIVE)) return falha(new Error(FALTOU_DRIVE));
        const t = { valor: r.access_token, expira: Date.now() + (r.expires_in ?? 3600) * 1000 };
        localStorage.setItem(CHAVE_TOKEN, JSON.stringify(t));
        ok(t);
      },
      error_callback: (e) => falha(new Error(e.type === 'popup_closed' ? 'A janela do Google foi fechada.' : 'Não foi possível abrir o login do Google.')),
    });
    cliente.requestAccessToken({ prompt: '' });
  });
}

async function chamar(caminho: string, init: RequestInit = {}): Promise<Response> {
  const t = lerToken();
  if (!t) throw new PrecisaEntrar();
  const r = await fetch(API + caminho, { ...init, headers: { ...init.headers, Authorization: `Bearer ${t.valor}` } });
  if (r.status === 401) {
    localStorage.removeItem(CHAVE_TOKEN);
    throw new PrecisaEntrar();
  }
  if (r.status === 403 && (await r.clone().text()).includes('insufficientPermissions')) {
    // acesso guardado sem a permissão do Drive: descarta, para o próximo clique pedir de novo
    localStorage.removeItem(CHAVE_TOKEN);
    throw new Error(FALTOU_DRIVE);
  }
  if (!r.ok) throw new Error(`Google Drive respondeu ${r.status}.`);
  return r;
}

async function idDoArquivo(): Promise<string | null> {
  const q = encodeURIComponent(`name='${NOME_ARQUIVO}'`);
  const r = await chamar(`/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)&pageSize=1`);
  const { files } = (await r.json()) as { files: { id: string }[] };
  return files[0]?.id ?? null;
}

export const google: Conector = {
  id: 'google',
  nome: 'Google Drive',
  configurado: () => !!clientId(),
  // o Google não deixa abrir o login dentro do app Android/iOS (WebView); lá vai precisar de plugin nativo
  disponivelAqui: () => plataforma() === 'navegador' || plataforma() === 'pwa',
  conectado: () => !!lerToken(),
  async entrar(interativo) {
    if (!lerToken()) await pedirToken(interativo);
  },
  async sair() {
    const t = lerToken();
    localStorage.removeItem(CHAVE_TOKEN);
    if (t && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(t.valor);
  },
  async conta() {
    try {
      const r = await chamar('/oauth2/v3/userinfo');
      return ((await r.json()) as { email?: string }).email;
    } catch {
      return undefined;
    }
  },
  async baixar() {
    const id = await idDoArquivo();
    if (!id) return null;
    return (await chamar(`/drive/v3/files/${id}?alt=media`)).text();
  },
  async enviar(conteudo) {
    const id = await idDoArquivo();
    if (id) {
      await chamar(`/upload/drive/v3/files/${id}?uploadType=media`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: conteudo,
      });
      return;
    }
    const limite = 'giro' + crypto.randomUUID();
    const corpo =
      `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify({ name: NOME_ARQUIVO, parents: ['appDataFolder'] }) +
      `\r\n--${limite}\r\nContent-Type: application/json\r\n\r\n${conteudo}\r\n--${limite}--`;
    await chamar('/upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${limite}` }, body: corpo,
    });
  },
};
