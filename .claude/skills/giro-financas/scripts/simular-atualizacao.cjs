// Simula o app aberto na versão A, o site publicando a B e o app voltando para a tela.
// Use pelo simular-atualizacao.sh, que prepara as duas versões.
// App aberto na versão A; site publica B; a pessoa só volta para o app (sem recarregar).
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const S = process.argv[2];
(async () => {
  const ctx = await chromium.launchPersistentContext(`${S}/perfil2`, { viewport: { width: 1280, height: 800 } });
  const p = ctx.pages()[0] ?? await ctx.newPage();
  let recargas = 0; p.on('load', () => recargas++);
  const versao = async () => ((await p.locator('aside').innerText().catch(() => '')).includes('pessoais v2') ? 'B' : 'A');
  await p.goto(process.env.GIRO_URL || 'http://localhost:4181/giro-financas/'); await p.waitForTimeout(1500);
  await p.evaluate(async () => { await navigator.serviceWorker.ready; });
  await p.reload(); await p.waitForTimeout(1000);
  console.log('aberto na versão:', await versao(), '| controlada pelo SW:', await p.evaluate(() => !!navigator.serviceWorker.controller));

  execSync(`rm -rf ${S}/site2/giro-financas && cp -r ${S}/dist-b ${S}/site2/giro-financas`);
  await p.waitForTimeout(1500);
  console.log('site publicou B; sem voltar para a tela, continua em:', await versao());
  const antes = recargas;
  // simula o app voltando para a tela (segundo plano -> primeiro plano)
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForTimeout(4000);
  const final = await versao();
  console.log('depois de voltar para a tela:', final, '| a página recarregou sozinha:', recargas > antes);
  console.log(final === 'B' ? 'OK   atualizou sozinho ao voltar para a tela' : 'FALHA continuou na versão antiga');
  process.exitCode = final === 'B' ? 0 : 1;
  await ctx.close();
})();
