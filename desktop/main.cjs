/**
 * Giro para Windows (Electron): abre o mesmo app do site numa janela própria.
 * O que só um programa instalado consegue fazer fica aqui: login do Google pelo navegador, acesso
 * guardado com a proteção do Windows, leitura do arquivo de dados ligado e atualização sozinha.
 */
const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, safeStorage, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { criarGoogle, PrecisaEntrar } = require('./google.cjs');

// ID do cliente "App para computador" no Google Cloud. É público; não é segredo.
const CLIENT_ID = '513252347524-ame9bhguil9qlcmavk1h68uqss5f03si.apps.googleusercontent.com';
// Vem do segredo GOOGLE_DESKTOP_SECRET do GitHub, gravado no build (`.github/workflows/windows.yml`).
const segredoDoBuild = () => { try { return require('./segredo.json').segredo; } catch { return ''; } };
// só nos testes (fora do programa instalado) dá para trocar os endereços do Google e a pasta dos dados
const TESTE = !app.isPackaged && process.env.GIRO_TESTE ? JSON.parse(process.env.GIRO_TESTE) : null;
if (TESTE) app.setPath('userData', TESTE.pasta);
// no Linux dos testes não há cofre do sistema; no Windows a proteção é a da conta da pessoa (DPAPI)
if (TESTE && process.platform === 'linux') safeStorage.setUsePlainTextEncryption(true);

const PASTA_APP = path.join(__dirname, 'app');
const INICIO = 'giro://app/index.html';

// endereço próprio e fixo: é nele que o Chromium guarda os dados do app (IndexedDB). Não mude.
protocol.registerSchemesAsPrivileged([{ scheme: 'giro', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let janela = null;

function arquivoLocal(nome) {
  const caminho = path.join(app.getPath('userData'), nome);
  return {
    ler: () => { try { return fs.readFileSync(caminho); } catch { return null; } },
    gravar: (v) => fs.writeFileSync(caminho, v, { mode: 0o600 }),
    apagar: () => fs.rmSync(caminho, { force: true }),
  };
}

// ---------- Google ----------
function cofreDoGoogle() {
  const arquivo = arquivoLocal('google.bin');
  return {
    ler() {
      const v = arquivo.ler();
      if (!v) return null;
      try { return safeStorage.decryptString(v); } catch { return null; }
    },
    gravar(v) {
      // sem a proteção do sistema, não grava: o login vale só até fechar o programa
      if (safeStorage.isEncryptionAvailable()) arquivo.gravar(safeStorage.encryptString(v));
    },
    apagar: arquivo.apagar,
  };
}

/** Só a janela do próprio Giro pode usar a ponte. */
const doGiro = (e) => e.senderFrame?.url.startsWith('giro://app/');

/** Os erros vão como dados, porque o Electron muda a mensagem dos que atravessam a ponte. */
function responder(nome, fazer) {
  ipcMain.handle(nome, async (e, ...dados) => {
    if (!doGiro(e)) return { erro: 'Pedido recusado.' };
    try {
      return { valor: await fazer(...dados) };
    } catch (err) {
      return { erro: err.message, precisaEntrar: err instanceof PrecisaEntrar };
    }
  });
}

function prepararGoogle() {
  const google = criarGoogle({
    clientId: TESTE?.clientId ?? CLIENT_ID,
    segredo: TESTE?.segredo ?? segredoDoBuild(),
    enderecos: TESTE?.enderecos,
    nomeArquivo: 'giro.dados',
    cofre: cofreDoGoogle(),
    abrirNavegador: TESTE ? (u) => { fetch(u).catch(() => undefined); } : (u) => shell.openExternal(u),
  });
  ipcMain.on('google:situacao', (e) => { e.returnValue = { configurado: google.configurado(), conectado: google.conectado() }; });
  responder('google:entrar', async () => {
    try { await google.entrar(); } finally { mostrar(); }
  });
  responder('google:sair', google.sair);
  responder('google:conta', google.conta);
  responder('google:baixar', google.baixar);
  responder('google:enviar', (conteudo) => google.enviar(String(conteudo)));
}

// ---------- Arquivo de dados ligado ----------
function prepararArquivo() {
  const config = arquivoLocal('arquivo.json');
  const caminho = () => { try { return JSON.parse(config.ler()).caminho ?? null; } catch { return null; } };
  let vigia = null;
  let espera;

  function vigiar() {
    vigia?.close();
    vigia = null;
    const c = caminho();
    if (!c) return;
    try {
      // vigia a pasta: quem troca o arquivo inteiro (em vez de editar) também é percebido
      vigia = fs.watch(path.dirname(c), (_tipo, nome) => {
        if (nome && nome !== path.basename(c)) return;
        clearTimeout(espera);
        espera = setTimeout(() => janela?.webContents.send('arquivo:mudou'), 500);
      });
      vigia.on('error', () => { vigia?.close(); vigia = null; });
    } catch { /* a pasta não existe agora: o arquivo é lido de novo ao abrir o app */ }
  }

  responder('arquivo:nome', () => { const c = caminho(); return c && path.basename(c); });
  responder('arquivo:escolher', async () => {
    const r = TESTE?.arquivo ? { filePaths: [TESTE.arquivo] } : await dialog.showOpenDialog(janela, {
      title: 'Escolha o arquivo de dados do Giro',
      filters: [{ name: 'Dados do Giro', extensions: ['json'] }],
      properties: ['openFile'],
    });
    const [escolhido] = r.filePaths;
    if (!escolhido) return null;
    const texto = fs.readFileSync(escolhido, 'utf8');
    if (!JSON.parse(texto)?.tabelas) throw new Error('Este arquivo não é de dados do Giro.');
    config.gravar(JSON.stringify({ caminho: escolhido }));
    vigiar();
    return texto;
  });
  responder('arquivo:ler', () => {
    const c = caminho();
    if (!c) return null;
    try { return fs.readFileSync(c, 'utf8'); } catch { throw new Error('O arquivo de dados ligado não foi encontrado.'); }
  });
  // Devolve ao arquivo o que mudou no app. Só grava se ninguém mexeu nele desde a leitura; se mexeram,
  // devolve false e a vigia faz o app ler de novo. Troca o arquivo inteiro, para nunca ficar pela metade.
  responder('arquivo:gravar', (texto, lido) => {
    const c = caminho();
    if (!c || fs.readFileSync(c, 'utf8') !== String(lido)) return false;
    const novo = c + '.novo';
    try {
      fs.writeFileSync(novo, String(texto));
      fs.renameSync(novo, c);
    } catch {
      fs.rmSync(novo, { force: true });
      throw new Error('O Giro não conseguiu gravar no arquivo de dados ligado.');
    }
    return true;
  });
  responder('arquivo:desligar', () => { config.apagar(); vigiar(); });
  vigiar();
}

// ---------- Janela ----------
function mostrar() {
  if (!janela) return;
  if (janela.isMinimized()) janela.restore();
  janela.show();
  janela.focus();
}

function abrirJanela() {
  janela = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 560,
    title: 'Giro', backgroundColor: '#0b1120', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  janela.once('ready-to-show', mostrar);
  janela.on('closed', () => { janela = null; });
  // links de fora (Serasa, Banco Central...) abrem no navegador; a janela só mostra o Giro
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('giro://app/')) e.preventDefault(); });
  janela.webContents.session.setPermissionRequestHandler((_wc, permissao, ok) => ok(['clipboard-sanitized-write', 'persistent-storage'].includes(permissao)));
  // taxas e cotações públicas: nem toda API libera a leitura para o endereço próprio do programa
  const publicas = { urls: ['https://api.bcb.gov.br/*', 'https://brapi.dev/*'] };
  janela.webContents.session.webRequest.onHeadersReceived(publicas, ({ responseHeaders }, ok) => {
    const cabecalhos = Object.fromEntries(Object.entries(responseHeaders ?? {}).filter(([k]) => k.toLowerCase() !== 'access-control-allow-origin'));
    ok({ responseHeaders: { ...cabecalhos, 'Access-Control-Allow-Origin': ['*'] } });
  });
  janela.loadURL(INICIO);
}

function servirApp() {
  protocol.handle('giro', (pedido) => {
    const { host, pathname } = new URL(pedido.url);
    const caminho = path.join(PASTA_APP, decodeURIComponent(pathname));
    const dentro = path.relative(PASTA_APP, caminho);
    if (host !== 'app' || !dentro || dentro.startsWith('..') || path.isAbsolute(dentro)) return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(caminho).toString());
  });
}

function atualizarSozinho() {
  if (!app.isPackaged) return;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.on('error', (e) => console.warn('Atualização:', e.message));
  // baixa em segundo plano e instala quando a pessoa fecha o Giro
  const procurar = () => { autoUpdater.checkForUpdatesAndNotify({ title: 'Giro atualizado', body: 'A versão nova entra quando você fechar o app.' }).catch(() => undefined); };
  procurar();
  setInterval(procurar, 4 * 60 * 60 * 1000);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId('io.github.cabousb.giro');
  app.on('second-instance', mostrar);
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    servirApp();
    prepararGoogle();
    prepararArquivo();
    abrirJanela();
    atualizarSozinho();
  });
}
