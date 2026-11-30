// Confere o build do app Android (CAPACITOR=1, sem service worker) num navegador de celular (5 passos).
// Uso: npx vite build com CAPACITOR=1, `npx vite preview --port 4174`, depois GIRO_URL=http://localhost:4174/ node teste-nativo.cjs
// Testa o build do Android (sem service worker) num navegador em tamanho de celular.
const { chromium, devices } = require('playwright');
const base = process.env.GIRO_URL || 'http://localhost:4174/';
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext(devices['Pixel 7'])).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  await p.goto(base); await p.waitForTimeout(1500);
  ok(await p.getByText('Bem-vindo ao Giro').isVisible(), 'abre na tela de boas-vindas');
  ok(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length) === 0, 'nenhum service worker registrado');
  ok(!(await p.getByRole('button', { name: /Instalar/ }).isVisible().catch(() => false)), 'sem botão Instalar');
  await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
  await p.getByLabel('Valor em reais').fill('50');
  await p.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(500);
  ok(await p.getByText('Sobra de').isVisible(), 'lançamento salvo');
  await p.goto(base + '#/investir'); await p.waitForTimeout(3000);
  ok(await p.getByText(/^\d+,\d+%$/).first().isVisible(), 'Investir busca as taxas do Banco Central');
  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})();
