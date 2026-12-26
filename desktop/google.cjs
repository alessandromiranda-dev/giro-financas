/**
 * Login do Google e arquivo do Giro no Drive, para o programa de Windows.
 *
 * O Google não deixa o login abrir dentro de um programa: ele abre no navegador da pessoa, e a resposta
 * volta para um endereço local (127.0.0.1) que só existe durante o login. PKCE protege essa troca.
 * https://developers.google.com/identity/protocols/oauth2/native-app
 *
 * Os acessos ficam só aqui, no processo principal: a tela do app nunca vê o token.
 */
const http = require('node:http');
const { createHash, randomBytes } = require('node:crypto');

const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.appdata';
const ESCOPOS = `${ESCOPO_DRIVE} openid email`;
const PRAZO_LOGIN = 5 * 60_000;

class PrecisaEntrar extends Error {
  constructor() { super('É preciso entrar de novo na conta.'); this.name = 'PrecisaEntrar'; }
}

const pagina = (titulo, texto) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Giro</title>
<body style="font-family:system-ui;display:grid;place-items:center;height:90vh;text-align:center"><div><h1>${titulo}</h1><p>${texto}</p></div></body></html>`;

/**
 * @param {object} o
 * @param {string} o.clientId   cliente "App para computador" do Google Cloud (não é segredo)
 * @param {string} [o.segredo]  "chave secreta" desse cliente. O Google exige mandar, mas em programas instalados ela
 *   não protege nada (qualquer um pode extrair); quem protege é o PKCE. Mesmo assim, fica fora do repositório.
 * @param {string} o.nomeArquivo nome do arquivo na pasta do app
 * @param {(url: string) => unknown} o.abrirNavegador
 * @param {{ ler(): string | null, gravar(v: string): void, apagar(): void }} o.cofre guarda o acesso criptografado
 * @param {{ login: string, token: string, revogar: string, api: string }} [o.enderecos]
 */
function criarGoogle({ clientId, segredo, nomeArquivo, abrirNavegador, cofre, enderecos }) {
  const url = enderecos ?? {
    login: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    revogar: 'https://oauth2.googleapis.com/revoke',
    api: 'https://www.googleapis.com',
  };
  let acesso = null; // { valor, expira }
  let renovando = null;
  let cancelarLogin = null;

  async function pedir(corpo) {
    const r = await fetch(url.token, { method: 'POST', body: new URLSearchParams({ client_id: clientId, client_secret: segredo, ...corpo }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(`O Google não liberou o acesso (${j.error_description ?? j.error ?? r.status}).`), { codigo: j.error });
    acesso = { valor: j.access_token, expira: Date.now() + ((j.expires_in ?? 3600) - 60) * 1000 };
    return j;
  }

  function esperarResposta(state) {
    let fechar;
    const pronto = new Promise((ok, falha) => {
      let codigoOk; let codigoFalha;
      const codigo = new Promise((o, f) => { codigoOk = o; codigoFalha = f; });
      codigo.catch(() => undefined);
      const servidor = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname !== '/' || u.searchParams.get('state') !== state) { res.writeHead(404).end(); return; }
        const deu = u.searchParams.get('code');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' });
        res.end(deu ? pagina('Tudo certo!', 'Pode fechar esta aba e voltar para o Giro.') : pagina('Acesso não autorizado', 'Volte para o Giro e tente de novo.'));
        if (deu) codigoOk(deu); else codigoFalha(new Error('Acesso não autorizado.'));
      });
      const prazo = setTimeout(() => codigoFalha(new Error('O login do Google não foi concluído. Tente de novo.')), PRAZO_LOGIN);
      cancelarLogin = () => codigoFalha(new Error('O login anterior foi cancelado.'));
      fechar = () => { clearTimeout(prazo); servidor.close(); cancelarLogin = null; };
      servidor.on('error', falha);
      servidor.listen(0, '127.0.0.1', () => ok({ porta: servidor.address().port, codigo }));
    });
    return { pronto, fechar: () => fechar?.() };
  }

  async function entrar() {
    // clicou de novo sem terminar o login anterior: começa outra vez
    cancelarLogin?.();
    const verificador = randomBytes(48).toString('base64url');
    const state = randomBytes(24).toString('base64url');
    const espera = esperarResposta(state);
    try {
      const { porta, codigo } = await espera.pronto;
      const retorno = `http://127.0.0.1:${porta}`;
      const q = new URLSearchParams({
        client_id: clientId, redirect_uri: retorno, response_type: 'code', scope: ESCOPOS, state,
        code_challenge: createHash('sha256').update(verificador).digest('base64url'), code_challenge_method: 'S256',
      });
      await abrirNavegador(`${url.login}?${q}`);
      const j = await pedir({ grant_type: 'authorization_code', code: await codigo, code_verifier: verificador, redirect_uri: retorno });
      if (j.scope && !j.scope.split(' ').includes(ESCOPO_DRIVE)) {
        acesso = null;
        throw new Error('Faltou a permissão do Google Drive. Clique de novo e marque a caixinha do Drive na página do Google.');
      }
      if (j.refresh_token) cofre.gravar(j.refresh_token);
    } finally {
      espera.fechar();
    }
  }

  async function token() {
    if (acesso && acesso.expira > Date.now()) return acesso.valor;
    const guardado = cofre.ler();
    if (!guardado) throw new PrecisaEntrar();
    // duas chamadas ao mesmo tempo renovam uma vez só
    renovando ??= pedir({ grant_type: 'refresh_token', refresh_token: guardado }).finally(() => { renovando = null; });
    try {
      await renovando;
    } catch (e) {
      if (e.codigo === 'invalid_grant') { cofre.apagar(); throw new PrecisaEntrar(); }
      throw e;
    }
    return acesso.valor;
  }

  async function chamar(caminho, init = {}, tentarDeNovo = true) {
    const r = await fetch(url.api + caminho, { ...init, headers: { ...init.headers, Authorization: `Bearer ${await token()}` } });
    if (r.status === 401) {
      acesso = null;
      if (tentarDeNovo) return chamar(caminho, init, false);
      cofre.apagar();
      throw new PrecisaEntrar();
    }
    if (!r.ok) throw new Error(`Google Drive respondeu ${r.status}.`);
    return r;
  }

  async function idDoArquivo() {
    const q = encodeURIComponent(`name='${nomeArquivo}'`);
    const { files } = await (await chamar(`/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)&pageSize=1`)).json();
    return files[0]?.id ?? null;
  }

  return {
    configurado: () => !!clientId && !!segredo,
    conectado: () => !!acesso || !!cofre.ler(),
    entrar,
    async sair() {
      const t = cofre.ler() ?? acesso?.valor;
      acesso = null;
      cofre.apagar();
      if (t) await fetch(url.revogar, { method: 'POST', body: new URLSearchParams({ token: t }) }).catch(() => undefined);
    },
    async conta() {
      return (await (await chamar('/oauth2/v3/userinfo')).json()).email;
    },
    async baixar() {
      const id = await idDoArquivo();
      return id ? (await chamar(`/drive/v3/files/${id}?alt=media`)).text() : null;
    },
    async enviar(conteudo) {
      const id = await idDoArquivo();
      if (id) {
        await chamar(`/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: conteudo });
        return;
      }
      const limite = 'giro' + randomBytes(16).toString('hex');
      const corpo =
        `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
        JSON.stringify({ name: nomeArquivo, parents: ['appDataFolder'] }) +
        `\r\n--${limite}\r\nContent-Type: application/json\r\n\r\n${conteudo}\r\n--${limite}--`;
      await chamar('/upload/drive/v3/files?uploadType=multipart&fields=id', {
        method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${limite}` }, body: corpo,
      });
    },
  };
}

module.exports = { criarGoogle, PrecisaEntrar, ESCOPO_DRIVE };
