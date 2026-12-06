// Bateria do modo escuro (10 passos): Claro/Escuro/Automático, preferência salva e sem piscar ao abrir.
// Uso: GIRO_URL=... node teste-tema.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', colorScheme: 'light' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const escuro = () => p.evaluate(() => document.documentElement.classList.contains('dark'));
  const corBarra = () => p.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
  const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';

  await p.goto(base); await p.waitForTimeout(600);
  ok(!(await escuro()), 'sistema claro + Automático = claro');
  ok(await corBarra() === '#ffffff', 'barra do navegador branca no claro');

  await p.getByRole('button', { name: 'Mais' }).click(); await p.waitForTimeout(300);
  ok(await p.getByRole('radio', { name: 'Automático' }).getAttribute('aria-checked') === 'true', 'Automático vem marcado');
  await p.getByRole('radio', { name: 'Escuro' }).click(); await p.waitForTimeout(200);
  ok(await escuro(), 'escolher Escuro aplica na hora');
  ok(await corBarra() === '#131c2e', 'barra do navegador escura');
  await p.screenshot({ path: `${out}/celular-mais.png` });
  await p.keyboard.press('Escape');

  // ao recarregar, já nasce escuro (script do index.html, antes do React)
  await p.goto(base + '#/lancamentos', { waitUntil: 'commit' });
  await p.waitForFunction(() => document.body !== null);
  ok(await escuro(), 'recarregar: escuro aplicado antes do app carregar');
  await p.waitForTimeout(600);

  await p.getByRole('button', { name: 'Novo lançamento' }).last().click(); await p.waitForTimeout(300);
  await p.getByLabel('Valor em reais').fill('89,90');
  await p.getByRole('button', { name: 'Alimentação' }).click();
  await p.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Novo lançamento' }).last().click(); await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/celular-form.png` });
  await p.keyboard.press('Escape');

  // sistema muda para escuro, mas a pessoa escolheu Claro → continua claro
  await p.getByRole('button', { name: 'Mais' }).click(); await p.waitForTimeout(300);
  await p.getByRole('radio', { name: 'Claro' }).click(); await p.waitForTimeout(200);
  await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(200);
  ok(!(await escuro()), 'Claro escolhido ignora o sistema escuro');

  // Automático acompanha o sistema na hora
  await p.getByRole('radio', { name: 'Automático' }).click(); await p.waitForTimeout(200);
  ok(await escuro(), 'Automático + sistema escuro = escuro');
  await p.emulateMedia({ colorScheme: 'light' }); await p.waitForTimeout(200);
  ok(!(await escuro()), 'Automático volta ao claro quando o sistema muda');
  ok(await p.evaluate(() => localStorage.getItem('giro-tema')) === null, 'Automático não deixa preferência salva');

  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})();
