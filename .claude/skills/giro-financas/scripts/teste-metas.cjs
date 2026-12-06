// Bateria de metas (19 passos): criar, guardar, retirar, editar até concluir, apagar registro, excluir.
// Uso: GIRO_URL=... node teste-metas.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('dialog', d => d.accept());
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const vis = (t, o) => p.getByText(t, o).first().isVisible().catch(() => false);
  const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';
  // prazo daqui a 10 meses (contando este), dia 15
  const d = new Date(); d.setDate(15); d.setMonth(d.getMonth() + 9);
  const prazo = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-15`;

  await p.goto(base); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Mais' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Metas/ }).click(); await p.waitForTimeout(500);
  ok(await p.locator('header h1').innerText() === 'Metas', 'Mais → Metas abre a página');
  ok(await vis('Nenhuma meta ainda'), 'estado vazio');

  await p.getByRole('button', { name: 'Nova meta' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Criar meta' }).click();
  ok(await vis('Dê um nome para a meta.'), 'valida nome');
  await p.getByPlaceholder('Ex.: Viagem de férias').fill('Viagem');
  await p.getByRole('button', { name: 'Criar meta' }).click();
  ok(await vis('Informe quanto você quer juntar.'), 'valida valor');
  await p.getByRole('button', { name: 'Ícone ✈️' }).click();
  await p.getByLabel('Quero juntar (R$)').fill('1.200');
  await p.getByLabel('Já tenho (R$)').fill('200');
  await p.getByLabel('Prazo (opcional)').fill(prazo);
  await p.screenshot({ path: `${out}/celular-form-meta.png` });
  await p.getByRole('button', { name: 'Criar meta' }).click(); await p.waitForTimeout(500);
  ok(await p.getByRole('dialog', { name: '✈️ Viagem' }).isVisible(), 'criar abre o detalhe da meta');
  ok(await vis('R$ 100,00'), 'calcula R$ 100,00 por mês (1.000 que faltam em 10 meses)');
  ok(await vis('valor inicial'), 'o "já tenho" aparece como valor inicial');
  ok(await p.getByLabel('Valor da movimentação').inputValue() === '100,00', 'sugere guardar R$ 100,00 este mês');

  await p.getByLabel('Valor da movimentação').fill('50');
  await p.getByRole('button', { name: 'Guardar na meta' }).click(); await p.waitForTimeout(300);
  ok(await vis('+ R$ 50,00'), 'guardar aparece no histórico');
  ok(await vis('R$ 250,00'), 'total guardado vira R$ 250,00');
  ok(await vis('Este mês: R$ 50,00'), 'este mês conta só o que foi guardado agora');
  await p.screenshot({ path: `${out}/celular-detalhe-meta.png` });

  await p.getByRole('button', { name: 'Retirar', exact: true }).click();
  await p.getByLabel('Valor da movimentação').fill('1000');
  await p.getByRole('button', { name: 'Retirar da meta' }).click();
  ok(await vis('Só há R$ 250,00 guardado nesta meta.'), 'não deixa retirar mais do que tem');
  await p.getByLabel('Valor da movimentação').fill('30');
  await p.getByRole('button', { name: 'Retirar da meta' }).click(); await p.waitForTimeout(300);
  ok(await vis('− R$ 30,00'), 'retirada aparece no histórico');

  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await vis('18%'), 'cartão mostra 18% (220 de 1.200)');
  await p.screenshot({ path: `${out}/celular-metas.png` });

  // editar até concluir
  await p.getByRole('button', { name: /Viagem/ }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Editar meta' }).click(); await p.waitForTimeout(300);
  ok(await p.getByLabel('Quero juntar (R$)').inputValue() === '1200,00', 'edição traz o valor preenchido');
  await p.getByLabel('Quero juntar (R$)').fill('200');
  await p.getByRole('button', { name: 'Salvar alterações' }).click(); await p.waitForTimeout(400);
  ok(await vis('Meta atingida! 🎉', { exact: false }), 'atingir o valor conclui a meta');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await vis('Concluídas'), 'meta vai para Concluídas');

  // apagar a retirada volta a ter 250 (continua concluída) e apagar registros
  await p.getByRole('button', { name: /Viagem/ }).click(); await p.waitForTimeout(300);
  const antes = await p.getByRole('button', { name: 'Apagar registro' }).count();
  await p.getByRole('button', { name: 'Apagar registro' }).first().click(); await p.waitForTimeout(300);
  ok(await p.getByRole('button', { name: 'Apagar registro' }).count() === antes - 1, 'apagar registro remove do histórico');

  await p.getByRole('button', { name: 'Excluir meta' }).click(); await p.waitForTimeout(400);
  ok(await vis('Nenhuma meta ainda'), 'excluir meta volta ao estado vazio');
  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})();
