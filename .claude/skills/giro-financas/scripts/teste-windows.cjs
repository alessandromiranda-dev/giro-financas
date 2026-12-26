// Bateria do programa de Windows (Electron) com o Google simulado: login pelo navegador, dois aparelhos com os
// mesmos dados, reabrir sem novo login, permissão do Drive faltando e arquivo de dados ligado.
// Antes: npm run build:windows && (cd desktop && npm ci)
// Uso (no Linux, com xvfb-run -a): node teste-windows.cjs <pasta-saida> [pasta-do-repositorio]
const { _electron } = require('playwright');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const out = process.argv[2] || '.';
const desktop = path.join(path.resolve(process.argv[3] || '.'), 'desktop');
const executablePath = require(path.join(desktop, 'node_modules', 'electron'));

// Google e Drive de mentira. `estado` muda de um passo para o outro.
const estado = { semDrive: false, logins: 0, renovacoes: 0, vale: 'token-1', arquivo: null, revogados: [] };
let desafio = null;
const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  let corpo = ''; for await (const c of req) corpo += c;
  const json = (o, s = 200) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u.pathname === '/auth') {
    estado.logins++;
    desafio = u.searchParams.get('code_challenge');
    res.writeHead(302, { Location: `${u.searchParams.get('redirect_uri')}?code=codigo&state=${u.searchParams.get('state')}` });
    return res.end();
  }
  if (u.pathname === '/token') {
    const p = new URLSearchParams(corpo);
    if (p.get('client_secret') !== 'segredo-teste') return json({ error: 'invalid_request' }, 400);
    if (p.get('grant_type') === 'refresh_token') {
      if (estado.revogados.includes(p.get('refresh_token'))) return json({ error: 'invalid_grant' }, 400);
      estado.renovacoes++;
      return json({ access_token: estado.vale, expires_in: 3600 });
    }
    if (createHash('sha256').update(p.get('code_verifier')).digest('base64url') !== desafio) return json({ error: 'invalid_grant' }, 400);
    return json({ access_token: estado.vale, expires_in: 3600, refresh_token: 'renova-' + estado.logins, scope: estado.semDrive ? 'openid email' : 'openid email https://www.googleapis.com/auth/drive.appdata' });
  }
  if (u.pathname === '/revoke') return json({});
  if (req.headers.authorization !== `Bearer ${estado.vale}`) return json({}, 401);
  if (u.pathname === '/oauth2/v3/userinfo') return json({ email: 'alguem@exemplo.com' });
  if (u.pathname === '/drive/v3/files') return json({ files: estado.arquivo ? [{ id: 'arq1' }] : [] });
  if (u.pathname === '/drive/v3/files/arq1') return res.end(estado.arquivo);
  if (req.method === 'PATCH') { estado.arquivo = corpo; return json({}); }
  if (u.pathname === '/upload/drive/v3/files') { estado.arquivo = corpo.split('\r\n\r\n')[2].split('\r\n--giro')[0]; return json({ id: 'arq1' }); }
  json({}, 404);
});

(async () => {
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const raiz = `http://127.0.0.1:${servidor.address().port}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'giro-windows-'));
  const dados = path.join(tmp, 'dados.json');
  const errs = [];
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const abrir = async (nome) => {
    const app = await _electron.launch({
      executablePath, args: ['--no-sandbox', desktop],
      env: { ...process.env, GIRO_TESTE: JSON.stringify({ pasta: path.join(tmp, nome), clientId: 'teste', segredo: 'segredo-teste', arquivo: dados, enderecos: { login: raiz + '/auth', token: raiz + '/token', revogar: raiz + '/revoke', api: raiz } }) },
    });
    const p = await app.firstWindow();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_|bcb\.gov/.test(m.text()) && errs.push(m.text()));
    await p.waitForSelector('#root main');
    return [app, p];
  };
  const texto = (p, t, timeout = 8000) => p.waitForFunction((x) => document.body.innerText.includes(x), t, { timeout }).then(() => true, () => false);
  const ir = async (p, rota, espera) => { await p.evaluate((r) => { location.hash = r; }, rota); return texto(p, espera); };
  const lancar = async (p, valor, descricao) => {
    await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
    await p.getByLabel('Valor em reais').fill(valor);
    await p.getByPlaceholder('Ex.: Mercado').fill(descricao);
    await p.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(400);
  };
  const entrar = async (p, senha, nova) => {
    await ir(p, '#/ajustes', 'Sincronização na nuvem');
    await p.getByRole('button', { name: 'Entrar com Google' }).click();
    if (!(await texto(p, nova ? 'Crie uma senha da nuvem' : 'Encontramos dados do Giro'))) return false;
    await p.getByLabel(/^Senha da nuvem/).fill(senha);
    if (nova) await p.getByLabel('Repita a senha').fill(senha);
    await p.getByRole('button', { name: 'Continuar' }).click();
    return texto(p, 'Última sincronização');
  };

  let [appA, a] = await abrir('a');
  await lancar(a, '100', 'Mercado no computador');
  await ir(a, '#/ajustes', 'Sobre o app');
  ok(await a.getByTestId('plataforma').innerText() === 'Programa para Windows', 'reconhece que é o programa de Windows');
  ok(await a.evaluate(() => typeof window.require === 'undefined' && typeof window.process === 'undefined'), 'a tela não tem acesso ao sistema');
  ok(await a.evaluate(() => fetch('giro://app/..%5C..%2Fmain.cjs').then((r) => r.status, () => 404)) === 404, 'não serve arquivos de fora do app');

  estado.semDrive = true;
  await a.getByRole('button', { name: 'Entrar com Google' }).click();
  ok(await texto(a, 'Faltou a permissão do Google Drive'), 'sem a caixinha do Drive, explica o que marcar');
  estado.semDrive = false;
  ok(await entrar(a, 'senha-nuvem-1', true), 'A: entra pelo navegador, cria a senha e sincroniza');
  ok(await texto(a, 'alguem@exemplo.com'), 'A: mostra a conta');
  ok(!!estado.arquivo && !estado.arquivo.includes('Mercado') && JSON.parse(estado.arquivo).formato === 'giro-nuvem', 'o arquivo na nuvem está criptografado');
  await a.screenshot({ path: `${out}/windows-ajustes.png` });

  // outro aparelho
  const [appB, b] = await abrir('b');
  await lancar(b, '30', 'Padaria no outro');
  ok(await entrar(b, 'senha-nuvem-1', false), 'B: entra na mesma conta com a mesma senha');
  await ir(b, '#/lancamentos', 'Padaria no outro');
  ok(await texto(b, 'Mercado no computador'), 'B: recebe o lançamento de A');
  await appB.close();

  // reabrir: continua conectado, sem novo login
  await appA.close();
  const logins = estado.logins;
  [appA, a] = await abrir('a');
  await ir(a, '#/lancamentos', 'Mercado no computador');
  ok(await texto(a, 'Padaria no outro', 15000), 'A: ao reabrir, sincroniza sozinho e recebe o de B');
  ok(estado.logins === logins && estado.renovacoes > 0, 'A: sem pedir login de novo');

  // o acesso de 1 hora venceu
  estado.vale = 'token-2';
  await ir(a, '#/ajustes', 'Sincronizar agora');
  await a.getByRole('button', { name: 'Sincronizar agora' }).click(); await a.waitForTimeout(1200);
  ok(estado.logins === logins && await texto(a, 'Última sincronização'), 'A: acesso vencido é renovado sozinho');

  // arquivo de dados ligado: junta, e relê quando o arquivo muda
  const foto = (n) => JSON.stringify({ versao: 1, geradaEm: Date.now(), excluidos: [], tabelas: { dividas: [], pendencias: [], metas: [], config: [],
    lancamentos: Array.from({ length: n }, (_, i) => ({ uid: 'arq-' + i, atualizadoEm: Date.now(), tipo: 'despesa', descricao: 'Do arquivo ' + i, valor: 10, data: new Date().toLocaleDateString('sv'), categoria: 'Outros', recorrente: false })) } });
  fs.writeFileSync(dados, foto(1));
  await ir(a, '#/backup', 'Receber dados de um arquivo');
  await a.getByRole('button', { name: 'Escolher arquivo' }).click();
  ok(await texto(a, 'Dados recebidos') && await texto(a, 'Ler dados.json agora'), 'liga o arquivo de dados');
  await ir(a, '#/lancamentos', 'Do arquivo 0');
  fs.writeFileSync(dados, foto(2));
  ok(await texto(a, 'Do arquivo 1'), 'relê sozinho na hora em que o arquivo muda');
  ok(await texto(a, 'Mercado no computador'), 'sem apagar o que já estava no app');

  // o caminho de volta: o que muda no app vai para o arquivo, sem perder o que estava nele
  const noArquivo = () => JSON.parse(fs.readFileSync(dados, 'utf8'));
  const descricoes = () => noArquivo().tabelas.lancamentos.map((l) => l.descricao);
  const ate = async (f) => { for (let i = 0; i < 40; i++) { try { if (f()) return true; } catch { /* sendo trocado */ } await a.waitForTimeout(200); } return false; };
  await lancar(a, '12', 'Lanche no app');
  ok(await ate(() => ['Lanche no app', 'Mercado no computador', 'Padaria no outro', 'Do arquivo 0', 'Do arquivo 1'].every((d) => descricoes().includes(d))), 'o arquivo recebe o que foi lançado no app e na nuvem');
  await a.waitForTimeout(2000);
  const parado = fs.statSync(dados).mtimeMs;
  await a.waitForTimeout(2500);
  ok(fs.statSync(dados).mtimeMs === parado, 'sem mudanças, o arquivo não é regravado');
  const f = noArquivo();
  const saiu = f.tabelas.lancamentos.find((l) => l.descricao === 'Do arquivo 0');
  f.tabelas.lancamentos = f.tabelas.lancamentos.filter((l) => l !== saiu);
  f.excluidos.push({ uid: saiu.uid, tabela: 'lancamentos', em: Date.now() });
  Object.assign(f.tabelas.lancamentos.find((l) => l.descricao === 'Lanche no app'), { descricao: 'Lanche corrigido', atualizadoEm: Date.now() });
  fs.writeFileSync(dados, JSON.stringify(f));
  ok(await texto(a, 'Lanche corrigido') && !(await a.locator('main').innerText()).includes('Do arquivo 0'), 'correção e exclusão feitas no arquivo chegam ao app');
  ok(!fs.existsSync(dados + '.novo'), 'não sobra arquivo temporário');
  await a.screenshot({ path: `${out}/windows-lancamentos.png` });

  // acesso retirado na conta Google: pede para entrar de novo, sem perder dados
  estado.vale = 'token-3'; estado.revogados.push('renova-' + (logins - 1), 'renova-' + logins);
  await ir(a, '#/ajustes', 'Sincronizar agora');
  await a.getByRole('button', { name: 'Sincronizar agora' }).click();
  ok(await texto(a, 'O acesso à nuvem expirou'), 'acesso retirado: avisa');
  await a.getByRole('button', { name: 'Sincronizar agora' }).click(); await a.waitForTimeout(1500);
  ok(estado.logins === logins + 1 && !(await a.locator('main').innerText()).includes('expirou'), 'e o clique seguinte entra de novo');
  await appA.close();

  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  servidor.closeAllConnections(); servidor.close();
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((e) => { console.error('FALHA', e); process.exit(1); });
