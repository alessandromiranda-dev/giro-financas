// Bateria de "Receber dados de um arquivo" (Backup): junta sem apagar, relê o arquivo ligado no computador
// e recusa arquivo de dados em Importar backup. Uso: GIRO_URL=... node teste-entrada.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';
const foto = (saldo, em) => JSON.stringify({
  versao: 1, geradaEm: em, excluidos: [],
  tabelas: { dividas: [{ uid: 'teste-d1', atualizadoEm: em, credor: 'Banco do arquivo', tipo: 'outros', saldo, jurosMensal: 0, parcelaMinima: 10, emAtraso: false }] },
});
(async () => {
  const b = await chromium.launch();
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const errs = [];
  const abrir = async (opts, antes) => {
    const ctx = await b.newContext({ ...opts, serviceWorkers: 'block', locale: 'pt-BR' });
    if (antes) await ctx.addInitScript(antes);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    return p;
  };
  const ir = async (p, rota) => { await p.goto(base + '#' + rota); await p.reload(); await p.waitForTimeout(700); };
  const msg = (p) => p.getByTestId('msg-dados').innerText();

  // celular: sem acesso contínuo a arquivos, usa o seletor comum
  const cel = await abrir(devices['Pixel 7'], () => { delete window.showOpenFilePicker; });
  await ir(cel, '/backup');
  const arq = (texto) => ({ name: 'dados.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
  await cel.getByTestId('arquivo-dados').setInputFiles(arq(foto(100, 10)));
  await cel.waitForTimeout(400);
  ok(/recebidos/.test(await msg(cel)), 'celular: recebe o arquivo');
  await cel.getByTestId('arquivo-dados').setInputFiles(arq(foto(100, 10)));
  await cel.waitForTimeout(400);
  ok(/Já estava/.test(await msg(cel)), 'celular: o mesmo arquivo não duplica');
  cel.on('dialog', (d) => d.accept());
  await cel.locator('input[type=file]').first().setInputFiles(arq(foto(1, 99)));
  await cel.waitForTimeout(400);
  ok(/não de backup/.test(await cel.locator('main').innerText()), 'Importar backup recusa arquivo de dados');
  await cel.screenshot({ path: `${out}/celular-receber.png`, fullPage: true });
  await ir(cel, '/dividas');
  ok(/Banco do arquivo[\s\S]*100,00/.test(await cel.locator('main').innerText()), 'celular: a dívida continua lá');

  // computador: o arquivo fica ligado (aqui, um arquivo do armazenamento privado faz o papel do dados.json)
  const pc = await abrir({ viewport: { width: 1280, height: 900 } }, () => {
    window.gravarArquivo = async (texto) => {
      const h = await (await navigator.storage.getDirectory()).getFileHandle('dados.json', { create: true });
      const w = await h.createWritable(); await w.write(texto); await w.close();
      return h;
    };
    window.showOpenFilePicker = async () => [await (await navigator.storage.getDirectory()).getFileHandle('dados.json')];
  });
  await ir(pc, '/backup');
  await pc.evaluate((t) => window.gravarArquivo(t).then(() => {}), foto(100, 10));
  await pc.getByRole('button', { name: 'Escolher arquivo' }).click();
  await pc.getByRole('button', { name: /Ler dados.json agora/ }).waitFor();
  ok(true, 'computador: arquivo fica ligado');
  await pc.screenshot({ path: `${out}/pc-receber.png`, fullPage: true });
  await pc.evaluate((t) => window.gravarArquivo(t).then(() => {}), foto(70, 20));
  await ir(pc, '/dividas');
  ok(/Banco do arquivo[\s\S]*70,00/.test(await pc.locator('main').innerText()), 'computador: relê sozinho ao abrir');
  ok(errs.length === 0, 'sem erros na página ' + errs.join(' | '));
  await b.close();
  process.exit(falhas ? 1 : 0);
})();
