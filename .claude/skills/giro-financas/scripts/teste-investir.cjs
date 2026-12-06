// Bateria da trilha Investir (25 passos), com dados reais do Banco Central e da brapi.dev
// (precisa de internet para api.bcb.gov.br e brapi.dev). Uso: GIRO_URL=... node teste-investir.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/401|Failed to load resource|ERR_FAILED/.test(m.text()) && errs.push(m.text()));
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const vis = (t, o) => p.getByText(t, o).first().isVisible().catch(() => false);
  const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';
  const m = (k) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

  await p.goto(base); await p.waitForTimeout(600);
  await p.evaluate(async (meses) => {
    const db = await new Promise((r) => { const q = indexedDB.open('giro-financas'); q.onsuccess = () => r(q.result); });
    await new Promise((r) => { const t = db.transaction(['lancamentos', 'config'], 'readwrite');
      for (const mm of meses) {
        t.objectStore('lancamentos').add({ tipo: 'receita', descricao: 'Salário', valor: 4000, data: `${mm}-05`, categoria: 'Salário', recorrente: true });
        t.objectStore('lancamentos').add({ tipo: 'despesa', descricao: 'Contas', valor: 2500, data: `${mm}-06`, categoria: 'Moradia', recorrente: true });
      }
      t.objectStore('config').put({ id: 1, reservaAtual: 0, mesesReserva: 6 }); t.oncomplete = r; });
    db.close();
  }, [m(0), m(1), m(2)]);
  await p.goto(base + '#/investir'); await p.reload(); await p.waitForTimeout(3500);

  ok(await vis('Nível 1 de 4: Reserva de emergência'), 'começa no nível 1');
  ok(await vis('Selic', { exact: true }) && await p.getByText(/^\d+,?\d*%$/).first().isVisible(), 'taxas do Banco Central carregadas');
  const selic = await p.locator('text=Selic >> xpath=following-sibling::div[1]').first().innerText().catch(() => '?');
  console.log('     Selic na tela:', selic);
  ok(await vis('já descontado o IR de 17,5%'), 'comparação de R$ 1.000 em 1 ano');

  await p.getByRole('button', { name: /CLT/ }).click(); await p.waitForTimeout(300);
  ok(await vis('R$ 15.000,00'), 'CLT: reserva ideal 6 × R$ 2.500 = R$ 15.000');
  ok(await vis('3,8 salários'), 'equivale a 3,8 salários (renda média R$ 4.000)');
  await p.screenshot({ path: `${out}/celular-investir-n1.png` });

  // nível 2 travado com requisitos
  await p.getByRole('button', { name: /Nível 2: Renda fixa/ }).click(); await p.waitForTimeout(200);
  ok(await vis('Para liberar este nível'), 'nível 2 mostra as travas');

  await p.getByLabel('Quanto já tenho guardado (R$)').fill('15.000');
  await p.getByLabel('Quanto já tenho guardado (R$)').blur(); await p.waitForTimeout(400);
  ok(await vis('Reserva completa! 🎉'), 'reserva completa');
  ok(await vis('Nível 1 de 4'), 'ainda no nível 1 (falta o quiz)');

  const responder = async (nivel, resp) => {
    await p.getByRole('button', { name: new RegExp(`Fazer o quiz do nível ${nivel}`) }).click(); await p.waitForTimeout(300);
    const dlg = p.getByRole('dialog');
    for (let i = 0; i < resp.length; i++) await dlg.locator(`input[name=p${i}]`).nth(resp[i]).check();
    await dlg.getByRole('button', { name: 'Ver resultado' }).click(); await p.waitForTimeout(300);
  };
  await responder(1, [1, 2, 1]);
  ok(await vis('Você acertou 2 de 3'), 'quiz com erro não aprova e mostra quantas acertou');
  ok(await vis('💡', { exact: false }), 'mostra a explicação da errada');
  await p.screenshot({ path: `${out}/celular-quiz.png` });
  await p.getByRole('button', { name: 'Tentar de novo' }).click();
  const dlg = p.getByRole('dialog');
  for (const [i, r] of [1, 2, 0].entries()) await dlg.locator(`input[name=p${i}]`).nth(r).check();
  await dlg.getByRole('button', { name: 'Ver resultado' }).click(); await p.waitForTimeout(300);
  ok(await vis('Acertou tudo! 🎉'), 'quiz certo aprova');
  await dlg.getByRole('button', { name: 'Continuar' }).click(); await p.waitForTimeout(400);
  ok(await vis('Nível 2 de 4: Renda fixa para objetivos'), 'nível 2 liberado');

  await p.getByRole('button', { name: /Nível 2: Renda fixa/ }).click().catch(() => {}); await p.waitForTimeout(200);
  if (!(await vis('Fazer o quiz do nível 2'))) await p.getByRole('button', { name: /Nível 2: Renda fixa/ }).click();
  await responder(2, [1, 0, 2]); await p.getByRole('dialog').getByRole('button', { name: 'Continuar' }).click(); await p.waitForTimeout(300);
  ok(await vis('Nível 3 de 4'), 'nível 3 liberado após quiz 2');
  await p.getByRole('button', { name: /Nível 3: Fundos/ }).click(); await p.waitForTimeout(2500);
  ok(await vis('MXRF11'), 'FIIs de exemplo aparecem');
  ok(await p.locator('li:has-text("MXRF11")').getByText('sem chave').isVisible(), 'FII sem chave: avisa que precisa da chave');
  await responder(3, [1, 2, 0]); await p.getByRole('dialog').getByRole('button', { name: 'Continuar' }).click(); await p.waitForTimeout(300);
  ok(await vis('Nível 4 de 4: Ações'), 'nível 4 liberado após quiz 3');
  await p.getByRole('button', { name: /Nível 4: Ações/ }).click(); await p.waitForTimeout(4000);
  const linhaPetr = p.locator('li:has-text("PETR4")');
  ok(await linhaPetr.getByText(/R\$\s?\d/).first().isVisible(), 'PETR4 com preço ao vivo (sem chave)');
  console.log('     PETR4:', (await linhaPetr.innerText()).split('\n').slice(-3).join(' | '));
  await linhaPetr.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/celular-investir-n4.png` });

  // chave inválida
  await p.getByLabel('Token da brapi.dev').fill('chave-de-teste-invalida');
  await p.getByRole('button', { name: 'Salvar', exact: true }).click(); await p.waitForTimeout(4000);
  ok(await vis('Chave salva neste aparelho.'), 'salva a chave');
  ok(await p.locator('li:has-text("BOVA11")').getByText('chave inválida').isVisible(), 'chave inválida é avisada');
  ok(await p.evaluate(() => localStorage.getItem('giro-brapi-token')) === 'chave-de-teste-invalida', 'chave fica no localStorage');
  await p.getByRole('button', { name: 'Remover' }).click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => localStorage.getItem('giro-brapi-token')) === null, 'remover apaga a chave');

  // sem internet para o Banco Central: mantém as últimas taxas
  await p.route('https://api.bcb.gov.br/**', (r) => r.abort());
  await p.getByRole('button', { name: 'Atualizar taxas' }).click(); await p.waitForTimeout(1500);
  ok(await vis('Selic', { exact: true }) && await vis('Não foi possível buscar as taxas agora.'), 'falha na busca mantém as taxas guardadas e avisa');

  // dívida cara trava de novo
  await p.evaluate(async () => {
    const db = await new Promise((r) => { const q = indexedDB.open('giro-financas'); q.onsuccess = () => r(q.result); });
    await new Promise((r) => { const t = db.transaction(['dividas'], 'readwrite'); t.objectStore('dividas').add({ credor: 'Cartão', tipo: 'cartao_rotativo', saldo: 1000, jurosMensal: 14, parcelaMinima: 100, emAtraso: false }); t.oncomplete = r; });
    db.close();
  });
  await p.reload(); await p.waitForTimeout(1500);
  ok(await vis('Nível 1 de 4'), 'dívida cara trava os níveis de novo');
  ok(await vis('nenhuma dívida com juros acima de 1% ao mês', { exact: false }), 'mostra o motivo no próximo passo');
  await p.goto(base); await p.waitForTimeout(800);
  ok(await vis('Trilha de investimentos · nível 1 de 4'), 'Início mostra o atalho da trilha');
  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})();
