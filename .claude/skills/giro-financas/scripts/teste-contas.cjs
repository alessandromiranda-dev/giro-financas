// Bateria de contas (20 passos): cadastrar, saldo negativo, lançar numa conta, corrigir o saldo, renomear, excluir.
// Uso: GIRO_URL=... node teste-contas.cjs <pasta-saida>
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
  const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';
  const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const cartao = async (rotulo) => (await p.locator('.card', { hasText: rotulo }).first().innerText()).replace(/\u00a0/g, ' ');
  const linha = async (nome) => (await p.locator('li', { hasText: nome }).first().innerText()).replace(/\u00a0/g, ' ');
  const irContas = async () => { await p.goto(base + '#/contas'); await p.getByText(/Disponível agora|Nenhuma conta cadastrada/).waitFor(); await p.waitForTimeout(300); };
  const conta = async (nome, tipo, saldo, negativo) => {
    await p.getByRole('button', { name: 'Adicionar conta' }).first().click();
    const d = p.getByRole('dialog', { name: 'Nova conta' });
    await d.getByLabel('Nome').fill(nome);
    await d.getByLabel('Tipo').selectOption(tipo);
    await d.getByLabel('Saldo agora (R$)').fill(saldo);
    if (negativo) await d.getByRole('switch').click();
    await d.getByRole('button', { name: 'Adicionar conta' }).click(); await p.waitForTimeout(300);
  };
  const lancar = async ({ valor, desc, data, receita, nenhuma }) => {
    await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
    if (receita) await p.getByRole('button', { name: 'Receita' }).click();
    await p.getByLabel('Valor em reais').fill(valor);
    await p.getByPlaceholder(/Ex.: (Mercado|Salário)/).fill(desc);
    if (data) await p.locator('input[type=date]').fill(data);
    const s = p.getByLabel(receita ? 'Entrou em' : 'Saiu de');
    if (nenhuma) await s.selectOption('');
    await p.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(300);
  };

  await p.goto(base); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
  ok(await p.getByLabel('Saiu de').count() === 0, 'sem contas cadastradas, o lançamento não pergunta a conta');
  await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Mais' }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Contas/ }).click(); await p.waitForTimeout(500);
  ok(await p.getByText('Nenhuma conta cadastrada').isVisible(), 'Mais → Contas abre com a lista vazia');

  await p.getByRole('button', { name: 'Adicionar conta' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Adicionar conta' }).click();
  ok(await p.getByText('Informe o nome da conta.').isVisible(), 'valida o nome');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);

  await conta('Banco Azul', 'conta', '1.000,00');
  await conta('Banco Verde', 'conta', '50', true);
  await conta('Carteira', 'dinheiro', '90');
  await conta('Poupança', 'guardado', '500');
  ok((await cartao('Disponível agora')).includes('R$ 1.040,00'), 'disponível soma bancos e carteira e desconta o negativo');
  ok((await cartao('Guardado')).includes('R$ 500,00'), 'poupança aparece separada');
  ok(/-\s?R\$ 50,00/.test(await linha('Banco Verde')), 'conta negativa aparece com sinal de menos');

  await lancar({ valor: '100', desc: 'Feira' });
  ok((await linha('Banco Azul')).includes('R$ 900,00'), 'despesa de hoje desconta da primeira conta');
  await lancar({ valor: '30,50', desc: 'Venda', receita: true });
  ok((await linha('Banco Azul')).includes('R$ 930,50'), 'receita soma na conta');
  await lancar({ valor: '40', desc: 'Compra antiga', data: dia(-1) });
  ok((await linha('Banco Azul')).includes('R$ 930,50'), 'despesa de antes do saldo informado não desconta de novo');
  await lancar({ valor: '60', desc: 'Conta futura', data: dia(1) });
  ok((await linha('Banco Azul')).includes('R$ 930,50'), 'despesa futura só desconta no dia');
  await lancar({ valor: '70', desc: 'No cartão', nenhuma: true });
  ok((await linha('Banco Azul')).includes('R$ 930,50'), 'lançamento sem conta não mexe no saldo');
  await p.screenshot({ path: `${out}/celular-contas-lista.png` });

  await p.locator('li', { hasText: 'Banco Azul' }).getByRole('button').click();
  await p.getByLabel('Nome').fill('Banco Celeste');
  await p.getByRole('button', { name: 'Salvar alterações' }).click(); await p.waitForTimeout(300);
  ok((await linha('Banco Celeste')).includes('R$ 930,50'), 'renomear não muda o saldo');
  await p.locator('li', { hasText: 'Banco Celeste' }).getByRole('button').click();
  await p.getByLabel('Saldo agora (R$)').fill('800');
  await p.getByRole('button', { name: 'Salvar alterações' }).click(); await p.waitForTimeout(300);
  ok((await linha('Banco Celeste')).includes('R$ 800,00'), 'corrigir o saldo não desconta o que já tinha saído');
  await lancar({ valor: '10', desc: 'Café' });
  ok((await linha('Banco Celeste')).includes('R$ 790,00'), 'depois de corrigir, o próximo lançamento desconta');

  await p.goto(base + '#/lancamentos'); await p.getByText('Café').waitFor();
  await p.getByText('Café').click();
  ok(await p.getByLabel('Saiu de').locator('option:checked').innerText() === 'Banco Celeste', 'editar mostra a conta escolhida');
  await p.getByLabel('Saiu de').selectOption({ label: 'Carteira' });
  await p.getByRole('button', { name: 'Salvar alterações' }).click(); await p.waitForTimeout(300);
  await irContas();
  ok((await linha('Banco Celeste')).includes('R$ 800,00') && (await linha('Carteira')).includes('R$ 80,00'), 'trocar a conta do lançamento acerta os dois saldos');

  await p.goto(base + '#/'); await p.getByText('Saldo nas contas').waitFor(); await p.waitForTimeout(300);
  const inicio = await cartao('Saldo nas contas');
  ok(inicio.includes('R$ 830,00') && inicio.includes('mais R$ 500,00 guardados'), 'Início mostra o saldo das contas e o guardado');
  await p.reload(); await p.getByText('Saldo nas contas').waitFor(); await p.waitForTimeout(500);
  ok((await cartao('Saldo nas contas')).includes('R$ 830,00'), 'saldo continua depois de reabrir o app');

  await irContas();
  await p.locator('li', { hasText: 'Banco Verde' }).getByRole('button').click();
  ok(await p.getByRole('switch').getAttribute('aria-checked') === 'true' && await p.getByLabel('Saldo agora (R$)').inputValue() === '50,00', 'editar conta negativa vem com "Está negativo" ligado');
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/celular-contas-form.png` });
  await p.getByRole('button', { name: 'Excluir conta' }).click(); await p.waitForTimeout(300);
  ok(await p.locator('li', { hasText: 'Banco Verde' }).count() === 0, 'excluir tira a conta da lista');

  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})().catch((e) => { console.log('FALHA', e.message); process.exit(1); });
