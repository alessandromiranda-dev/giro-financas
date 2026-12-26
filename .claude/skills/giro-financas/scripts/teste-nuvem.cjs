// Bateria da sincronização na nuvem (21 passos) com o Google simulado: dois "aparelhos" (computador e celular)
// usam a mesma conta; confere criptografia, senha errada, junção dos dados, modo offline e volta da internet.
// O login (accounts.google.com) e o Drive (googleapis.com) são respondidos por este script, sem internet.
// Uso: GIRO_URL=... node teste-nuvem.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';

// "Google Drive" em memória: um arquivo por nome, na pasta do app
const drive = new Map();
let proximoId = 1;
async function fingirGoogle(ctx) {
  await ctx.addInitScript(() => localStorage.setItem('giro-google-client-id', 'teste.apps.googleusercontent.com'));
  await ctx.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({
    contentType: 'text/javascript',
    body: `window.google = { accounts: { oauth2: {
      initTokenClient: (c) => ({ requestAccessToken: (o) => { (window.__pedidos ||= []).push(o && o.prompt); setTimeout(() => {
        // __semDrive: a pessoa clicou em Continuar sem marcar a caixinha do Drive
        const semDrive = window.__semDrive; window.__semDrive = false;
        c.callback({ access_token: semDrive ? 'token-sem-drive' : 'token-teste', expires_in: 3600, scope: semDrive ? 'openid email' : c.scope });
      }, 50); } }),
      revoke: () => {} } } };`,
  }));
  await ctx.route('https://www.googleapis.com/**', async (r) => {
    const req = r.request();
    const url = new URL(req.url());
    if (req.headers().authorization === 'Bearer token-sem-drive')
      return r.fulfill({ status: 403, json: { error: { code: 403, errors: [{ reason: 'insufficientPermissions' }] } } });
    if (req.headers().authorization !== 'Bearer token-teste') return r.fulfill({ status: 401, body: '{}' });
    if (url.pathname === '/oauth2/v3/userinfo') return r.fulfill({ json: { email: 'alguem@exemplo.com' } });
    if (url.pathname === '/drive/v3/files' && req.method() === 'GET') {
      if (url.searchParams.get('spaces') !== 'appDataFolder') return r.fulfill({ status: 400, body: 'fora da pasta do app' });
      const nome = /name='([^']+)'/.exec(url.searchParams.get('q'))[1];
      const f = [...drive.values()].find((x) => x.nome === nome);
      return r.fulfill({ json: { files: f ? [{ id: f.id }] : [] } });
    }
    let m = /^\/drive\/v3\/files\/([^/]+)$/.exec(url.pathname);
    if (m && url.searchParams.get('alt') === 'media') return r.fulfill({ body: drive.get(m[1]).conteudo });
    m = /^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(url.pathname);
    if (m && req.method() === 'PATCH') { drive.get(m[1]).conteudo = req.postData(); return r.fulfill({ json: { id: m[1] } }); }
    if (url.pathname === '/upload/drive/v3/files' && req.method() === 'POST') {
      const partes = req.postData().split(/--giro[0-9a-f-]+/);
      const meta = JSON.parse(partes[1].split('\r\n\r\n')[1]);
      const conteudo = partes[2].split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
      if (!meta.parents.includes('appDataFolder')) return r.fulfill({ status: 400, body: 'fora da pasta do app' });
      const id = 'arq' + proximoId++;
      drive.set(id, { id, nome: meta.name, conteudo });
      return r.fulfill({ json: { id } });
    }
    r.fulfill({ status: 404, body: 'não simulado: ' + req.method() + ' ' + url.pathname });
  });
}

(async () => {
  const b = await chromium.launch();
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const errs = [];
  const aparelho = async (opts) => {
    const ctx = await b.newContext({ ...opts, serviceWorkers: 'block' });
    await fingirGoogle(ctx);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text()) && errs.push(m.text()));
    await p.goto(base); await p.waitForTimeout(500);
    return [ctx, p];
  };
  const texto = (p, t, timeout = 8000) => p.waitForFunction((x) => document.body.innerText.includes(x), t, { timeout }).then(() => true, () => false);
  const lancar = async (p, valor, descricao) => {
    await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
    await p.getByLabel('Valor em reais').fill(valor);
    await p.getByPlaceholder('Ex.: Mercado').fill(descricao);
    await p.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(400);
  };
  const lista = async (p) => { await p.goto(base + '#/lancamentos'); await p.waitForTimeout(700); return p.locator('main').innerText(); };

  // Aparelho A (computador): cria a nuvem
  const [ctxA, a] = await aparelho({ viewport: { width: 1280, height: 860 } });
  await lancar(a, '100', 'Mercado no computador');
  await a.goto(base + '#/ajustes'); await texto(a, 'Sincronização na nuvem');
  ok(await a.getByRole('button', { name: /Entrar com Microsoft.*em breve/ }).isDisabled(), 'A: OneDrive aparece "em breve" sem o ID do app da Microsoft');
  await a.getByRole('button', { name: 'Entrar com Google' }).click();
  ok(await texto(a, 'Crie uma senha da nuvem'), 'A: primeira vez pede para criar a senha da nuvem');
  await a.getByLabel(/Senha da nuvem/).fill('senha-nuvem-1');
  await a.getByLabel('Repita a senha').fill('senha-nuvem-1');
  await a.getByRole('button', { name: 'Continuar' }).click();
  ok(await texto(a, 'Última sincronização'), 'A: conectado e sincronizado');
  ok(await texto(a, 'alguem@exemplo.com'), 'A: mostra a conta Google');
  const arquivo = [...drive.values()][0];
  ok(drive.size === 1 && arquivo.nome === 'giro.dados', 'um único arquivo na pasta do app');
  ok(!arquivo.conteudo.includes('Mercado') && JSON.parse(arquivo.conteudo).formato === 'giro-nuvem', 'o arquivo na nuvem está criptografado');
  await a.screenshot({ path: `${out}/computador-nuvem.png`, fullPage: true });

  // Aparelho B (celular): já tem um lançamento próprio e entra na mesma conta
  const [ctxB, bb] = await aparelho(devices['Pixel 7']);
  await lancar(bb, '30', 'Padaria no celular');
  await bb.goto(base + '#/ajustes'); await texto(bb, 'Sincronização na nuvem');
  await bb.getByRole('button', { name: 'Entrar com Google' }).click();
  ok(await texto(bb, 'Encontramos dados do Giro'), 'B: encontra os dados que já estão na nuvem');
  await bb.getByLabel('Senha da nuvem').fill('senha-errada');
  await bb.getByRole('button', { name: 'Continuar' }).click();
  ok(await texto(bb, 'Senha da nuvem errada'), 'B: senha errada não abre');
  await bb.getByLabel('Senha da nuvem').fill('senha-nuvem-1');
  await bb.getByRole('button', { name: 'Continuar' }).click();
  ok(await texto(bb, 'Última sincronização'), 'B: senha certa conecta');
  await bb.screenshot({ path: `${out}/celular-nuvem.png`, fullPage: true });
  const listaB = await lista(bb);
  ok(listaB.includes('Mercado no computador') && listaB.includes('Padaria no celular'), 'B: tem os lançamentos dos dois aparelhos');

  // A recebe o que B criou
  await a.goto(base + '#/ajustes'); await texto(a, 'Sincronizar agora');
  await a.getByRole('button', { name: 'Sincronizar agora' }).click(); await a.waitForTimeout(1500);
  const listaA = await lista(a);
  ok(listaA.includes('Padaria no celular') && listaA.includes('Mercado no computador'), 'A: recebe o lançamento do celular, sem duplicar');
  ok((listaA.match(/Mercado no computador/g) || []).length === 1, 'A: nada duplicado');

  // B sem internet: guarda no aparelho e sobe sozinho quando a conexão volta
  await ctxB.setOffline(true);
  await bb.goto(base + '#/'); await bb.waitForTimeout(400);
  await lancar(bb, '12', 'Lanche sem internet');
  await bb.goto(base + '#/ajustes'); await texto(bb, 'Sincronizar agora');
  await bb.getByRole('button', { name: 'Sincronizar agora' }).click();
  ok(await texto(bb, 'Sem internet'), 'B: sem internet avisa que guardou no aparelho');
  await ctxB.setOffline(false);
  await bb.evaluate(() => window.dispatchEvent(new Event('online')));
  await bb.waitForTimeout(2500);
  await a.goto(base + '#/ajustes'); await texto(a, 'Sincronizar agora');
  await a.getByRole('button', { name: 'Sincronizar agora' }).click(); await a.waitForTimeout(1500);
  ok((await lista(a)).includes('Lanche sem internet'), 'B: quando a internet volta, sobe sozinho e A recebe');

  // o acesso do Google vence em 1 hora: o próximo toque renova sem pedir login, e a sincronização continua
  await a.goto(base + '#/'); await a.waitForTimeout(500);
  await a.evaluate(() => { localStorage.setItem('giro-google-token', JSON.stringify({ valor: 'token-teste', expira: Date.now() - 1000 })); window.__pedidos = []; });
  await lancar(a, '7', 'Café depois de 1 hora');
  await a.waitForTimeout(1500);
  const pedidos = await a.evaluate(() => window.__pedidos);
  const token = await a.evaluate(() => JSON.parse(localStorage.getItem('giro-google-token')));
  ok(pedidos.includes('none') && token.expira > Date.now() + 50 * 60_000, 'acesso vencido: o próximo toque renova sozinho, sem tela de login');
  await a.goto(base + '#/ajustes'); await texto(a, 'Última sincronização');
  ok(!(await a.locator('main').innerText()).includes('expirou'), 'depois de renovar, a sincronização segue sem pedir para entrar');

  // desconectar não apaga nada
  await a.goto(base + '#/ajustes'); await texto(a, 'Desconectar');
  await a.getByRole('button', { name: 'Desconectar' }).click();
  ok(await texto(a, 'Entrar com Google') && (await lista(a)).includes('Padaria no celular'), 'desconectar mantém os dados no aparelho');

  // caixinha do Drive não marcada na janela do Google
  await a.evaluate(() => { window.__semDrive = true; });
  await a.goto(base + '#/ajustes'); await texto(a, 'Entrar com Google');
  await a.getByRole('button', { name: 'Entrar com Google' }).click();
  ok(await texto(a, 'Faltou a permissão do Google Drive'), 'sem a caixinha do Drive, explica o que marcar');
  ok(await a.evaluate(() => localStorage.getItem('giro-google-token')) === null, 'e não guarda o acesso incompleto');
  // acesso incompleto guardado por uma versão antiga do app
  await a.evaluate(() => localStorage.setItem('giro-google-token', JSON.stringify({ valor: 'token-sem-drive', expira: Date.now() + 3.6e6 })));
  await a.getByRole('button', { name: 'Entrar com Google' }).click(); await a.waitForTimeout(800);
  ok(await a.evaluate(() => localStorage.getItem('giro-google-token')) === null, 'acesso incompleto antigo é descartado');
  await a.getByRole('button', { name: 'Entrar com Google' }).click();
  ok(await texto(a, 'Encontramos dados do Giro'), 'no clique seguinte, com a permissão, funciona');

  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})();
