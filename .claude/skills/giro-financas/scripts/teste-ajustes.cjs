// Bateria da tela Ajustes (14 passos): celular e computador, seta de voltar, backup baixado, e o que muda no app Android.
// Uso: GIRO_URL=... node teste-ajustes.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const out = process.argv[2] || '.';
const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';
(async () => {
  const b = await chromium.launch();
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const errs = [];
  const nova = async (opts) => {
    const ctx = await b.newContext({ ...opts, serviceWorkers: 'block', acceptDownloads: true });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    return [ctx, p];
  };
  const naTela = (p, texto) => p.waitForFunction((t) => document.querySelector('main')?.innerText.includes(t), texto, { timeout: 8000 }).then(() => true, () => false);

  // Celular: Ajustes aparece em "Mais"
  let [ctx, p] = await nova(devices['Pixel 7']);
  await p.goto(base); await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'Mais' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Ajustes/ }).click();
  ok(await naTela(p, 'Sobre o app'), 'celular: Mais → Ajustes abre a tela');
  ok((await p.getByTestId('plataforma').innerText()) === 'Navegador', 'celular: mostra que está no navegador');
  ok(!(await p.locator('[role=dialog]').isVisible().catch(() => false)), 'celular: o painel "Mais" fecha ao abrir Ajustes');
  await p.getByRole('radio', { name: 'Escuro' }).first().click(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.documentElement.classList.contains('dark')), 'celular: trocar tema em Ajustes aplica na hora');
  await p.screenshot({ path: `${out}/celular-ajustes.png`, fullPage: true });
  await p.getByRole('button', { name: 'Voltar' }).click();
  ok(await naTela(p, 'Sobra de') || await naTela(p, 'Bem-vindo'), 'celular: a seta ← volta para a tela anterior (Início)');
  ok(!(await p.getByRole('button', { name: 'Voltar' }).isVisible()), 'celular: Início (aba) mostra o logo, sem seta');
  await p.goto(base + '#/metas'); await p.waitForTimeout(500);
  ok(await p.getByRole('button', { name: 'Voltar' }).isVisible(), 'celular: telas do "Mais" mostram a seta ←');
  await p.goto('about:blank'); await p.goto(base + '#/juridico'); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Voltar' }).click(); await p.waitForTimeout(400);
  ok(p.url().endsWith('#/') && !p.url().includes('about:blank'), 'celular: aberto direto numa tela, a seta leva ao Início sem sair do app');
  await ctx.close();

  // Computador: menu lateral e backup baixado
  [ctx, p] = await nova({ viewport: { width: 1280, height: 860 } });
  await p.goto(base); await p.waitForTimeout(600);
  await p.getByRole('link', { name: 'Ajustes' }).click();
  ok(await naTela(p, 'Usar em outro aparelho'), 'computador: menu lateral → Ajustes');
  const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Fazer backup agora' }).click()]);
  const caminho = await download.path();
  const json = JSON.parse(fs.readFileSync(caminho, 'utf8'));
  ok(/^giro-backup-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()) && json.versao === 2, 'computador: backup baixado é um JSON válido');
  ok(await naTela(p, 'Backup baixado'), 'computador: avisa que o backup foi baixado');
  ok(/\d+\.\d+\.\d+/.test(await p.locator('dd').nth(1).innerText()), 'computador: mostra a versão do app');
  await p.screenshot({ path: `${out}/computador-ajustes.png`, fullPage: true });
  await ctx.close();

  // Android simulado: o Capacitor se reconhece pela ponte nativa do WebView
  [ctx, p] = await nova(devices['Pixel 7']);
  await ctx.addInitScript(() => { window.androidBridge = { postMessage() {} }; });
  await p.goto(base + '#/ajustes');
  ok(await naTela(p, 'App Android (APK)'), 'Android: Ajustes mostra "App Android (APK)"');
  await p.goto(base + '#/backup');
  ok(await naTela(p, 'dentro do app') && !(await naTela(p, 'Armazenamento protegido')), 'Android: Backup explica que os dados ficam dentro do app');
  await ctx.close();

  // o WebView simulado não responde à ponte; esses avisos são esperados
  const reais = errs.filter((e) => !/androidBridge|Capacitor|native|plugin is not implemented/i.test(e));
  console.log('erros no console:', reais);
  process.exitCode = falhas || reais.length ? 1 : 0;
  await b.close();
})();
