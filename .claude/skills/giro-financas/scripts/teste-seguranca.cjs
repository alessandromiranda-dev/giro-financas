// Bateria de segurança (20 passos): PIN e trava, tentativas erradas, travar ao voltar, modo discreto,
// backup com senha (exportar e importar) e "Esqueci o PIN".
// Uso: GIRO_URL=... node teste-seguranca.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const out = process.argv[2] || '.';
const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';
(async () => {
  const b = await chromium.launch();
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block', acceptDownloads: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('dialog', d => d.accept());
  const texto = (t) => p.waitForFunction((x) => document.body.innerText.includes(x), t, { timeout: 8000 }).then(() => true, () => false);
  const travado = () => p.getByRole('dialog', { name: 'App travado' }).isVisible();
  const digitar = async (pin) => { for (const n of pin) await p.keyboard.press(n); await p.waitForTimeout(700); };

  // dados de exemplo: um lançamento
  await p.goto(base); await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'Novo lançamento' }).first().click();
  await p.getByLabel('Valor em reais').fill('1234,56');
  await p.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(500);

  // criar PIN
  await p.goto(base + '#/ajustes'); await texto('Segurança e privacidade');
  await p.getByRole('button', { name: 'Criar PIN' }).click();
  const [novo, repete] = [p.getByLabel(/Novo PIN/), p.getByLabel('Repita o PIN')];
  await novo.fill('1234'); await repete.fill('1234'); await p.getByRole('button', { name: 'Criar PIN' }).last().click();
  ok(await texto('Evite sequências'), 'PIN fraco (1234) é recusado');
  await novo.fill('4829'); await repete.fill('4828'); await p.getByRole('button', { name: 'Criar PIN' }).last().click();
  ok(await texto('não são iguais'), 'PINs diferentes são recusados');
  await repete.fill('4829'); await p.getByRole('button', { name: 'Criar PIN' }).last().click();
  ok(await texto('PIN criado'), 'PIN criado');
  const guardado = await p.evaluate(() => localStorage.getItem('giro-seguranca'));
  ok(!guardado.includes('4829'), 'o PIN não fica salvo, só o resumo');

  // travar e destravar
  await p.getByRole('button', { name: 'Travar agora' }).first().click(); await p.waitForTimeout(300);
  ok(await travado(), 'botão do cadeado trava o app');
  ok(await p.locator('main').count() === 0, 'com o app travado, as telas nem existem na página');
  await p.screenshot({ path: `${out}/computador-trava.png` });
  await digitar('1111');
  ok(await texto('PIN errado'), 'PIN errado avisa');
  await digitar('4829');
  ok(!(await travado()) && await p.locator('main').count() === 1, 'PIN certo destrava');
  await p.reload(); await p.waitForTimeout(600);
  ok(await travado(), 'ao abrir de novo, o app começa travado');
  await digitar('4829');

  // travar ao voltar do segundo plano ("Na hora")
  await p.goto(base + '#/ajustes'); await texto('Travar quando');
  await p.getByRole('button', { name: 'Na hora' }).click();
  await p.evaluate(() => {
    const mudar = (v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
    mudar('hidden'); mudar('visible');
  });
  await p.waitForTimeout(300);
  ok(await travado(), 'trava ao voltar do segundo plano');
  await digitar('4829');

  // tentativas erradas
  await p.getByRole('button', { name: 'Travar agora' }).first().click(); await p.waitForTimeout(300);
  for (const errado of ['1111', '2222', '3333', '5555', '6666']) await digitar(errado);
  ok(await texto('Aguarde'), '5 erros seguidos fazem esperar');
  ok(await p.getByRole('button', { name: '5', exact: true }).isDisabled(), 'teclado bloqueado durante a espera');
  await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('giro-seguranca')); c.bloqueadoAte = 0; c.erros = 0; localStorage.setItem('giro-seguranca', JSON.stringify(c)); });
  await p.reload(); await p.waitForTimeout(600); await digitar('4829');

  // modo discreto
  await p.goto(base + '#/'); await texto('Sobra');
  await p.getByRole('button', { name: 'Esconder valores' }).click(); await p.waitForTimeout(500);
  const tela = await p.locator('main').innerText();
  ok(tela.includes('R$ ••••') && !/R\$\s?\d/.test(tela), 'modo discreto esconde todos os valores');
  await p.screenshot({ path: `${out}/computador-discreto.png` });
  await p.getByRole('button', { name: 'Mostrar valores' }).click(); await p.waitForTimeout(500);
  ok(/R\$\s?1\.234,56/.test(await p.locator('main').innerText()), 'mostrar valores volta ao normal');

  // backup com senha
  await p.goto(base + '#/backup'); await texto('Backup dos seus dados');
  await p.getByRole('switch', { name: /Proteger o backup/ }).click();
  await p.getByLabel(/Senha do backup/).fill('curta');
  await p.getByLabel('Repita a senha').fill('curta');
  await p.getByRole('button', { name: 'Exportar backup' }).click();
  ok(await texto('pelo menos 8'), 'senha curta é recusada');
  await p.getByLabel(/Senha do backup/).fill('senha-forte-1');
  await p.getByLabel('Repita a senha').fill('senha-forte-1');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar backup' }).click()]);
  const arquivo = await dl.path();
  const conteudo = fs.readFileSync(arquivo, 'utf8');
  ok(JSON.parse(conteudo).formato === 'giro-backup-protegido' && !conteudo.includes('1234.56'), 'backup exportado vem criptografado');
  await p.locator('input[type=file]:not([data-testid])').setInputFiles(arquivo);
  ok(await texto('Digite a senha'), 'importar backup protegido pede a senha');
  await p.getByLabel('Senha do backup', { exact: true }).fill('errada-123');
  await p.getByRole('button', { name: 'Abrir e importar' }).click();
  ok(await texto('Senha errada'), 'senha errada não abre o backup');
  await p.getByLabel('Senha do backup', { exact: true }).fill('senha-forte-1');
  await p.getByRole('button', { name: 'Abrir e importar' }).click();
  ok(await texto('importado com sucesso'), 'senha certa importa o backup');

  // esqueci o PIN
  await p.getByRole('button', { name: 'Travar agora' }).first().click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Esqueci o PIN' }).click();
  await p.getByRole('button', { name: 'Apagar tudo' }).click();
  await p.waitForTimeout(2500);
  ok(!(await travado()) && await texto('Bem-vindo ao Giro'), '"Esqueci o PIN" apaga tudo e recomeça sem trava');

  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})();
