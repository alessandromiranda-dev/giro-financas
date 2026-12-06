// Bateria de interação (23 passos): boas-vindas, lançamento rápido (criar/editar/validar/excluir),
// recorrentes, troca de mês, menu Mais e dívidas. Uso: GIRO_URL=... node teste-interacao.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('dialog', d => d.accept());
  let falhas = 0;
  const ok = (cond, msg) => { if (!cond) falhas++; console.log(cond ? 'OK  ' : 'FALHA', msg); };
  const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';

  // banco vazio -> boas-vindas
  await p.goto(base); await p.waitForTimeout(800);
  ok(await p.getByText('Bem-vindo ao Giro').isVisible(), 'boas-vindas com banco vazio');

  // criar lançamento pelo botão + da barra
  await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
  ok(await p.getByRole('dialog', { name: 'Novo lançamento' }).isVisible(), 'painel de novo lançamento abre');
  await p.getByLabel('Valor em reais').fill('1.234,56');
  await p.getByRole('button', { name: 'Transporte' }).click();
  ok(await p.locator('[aria-pressed=true]').count() === 1, 'só uma categoria marcada');
  const caixa = await p.getByLabel('Valor em reais').boundingBox();
  ok(caixa && caixa.y > 0 && caixa.y < 844, 'campo de valor visível na tela');
  const botao = await p.getByRole('button', { name: 'Adicionar', exact: true }).boundingBox();
  ok(botao && botao.y + botao.height <= 844, 'botão Adicionar visível sem rolar');
  await p.getByPlaceholder('Ex.: Mercado').fill('Gasolina');
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/celular-form.png` });
  await p.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await p.waitForTimeout(400);
  ok(!(await p.getByRole('dialog').isVisible().catch(() => false)), 'painel fecha ao salvar');
  ok(await p.getByText('Sobra de').isVisible(), 'início sai das boas-vindas após 1º lançamento');

  await p.getByRole('link', { name: 'Lançamentos' }).click(); await p.waitForTimeout(500);
  ok(await p.getByText('Gasolina').isVisible(), 'lançamento aparece na lista');
  ok(await p.getByText('− R$ 1.234,56').first().isVisible(), 'valor lido como 1.234,56');

  // editar
  await p.getByText('Gasolina').click();
  ok(await p.getByRole('dialog', { name: 'Editar lançamento' }).isVisible(), 'tocar na linha abre edição');
  ok(await p.getByLabel('Valor em reais').inputValue() === '1234,56', 'valor vem preenchido na edição');
  await p.getByPlaceholder('Ex.: Mercado').fill('Gasolina posto');
  await p.getByRole('button', { name: 'Salvar alterações' }).click(); await p.waitForTimeout(400);
  ok(await p.getByText('Gasolina posto').isVisible(), 'edição salva');

  // erro de validação
  await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
  await p.getByRole('button', { name: 'Adicionar', exact: true }).click();
  ok(await p.getByText('Informe um valor maior que zero.').isVisible(), 'valida valor vazio');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(!(await p.getByRole('dialog').isVisible().catch(() => false)), 'Esc fecha o painel');

  // excluir
  await p.getByText('Gasolina posto').click();
  await p.getByRole('button', { name: 'Excluir lançamento' }).click(); await p.waitForTimeout(400);
  ok(!(await p.getByText('Gasolina posto').isVisible().catch(() => false)), 'exclusão remove da lista');

  // recorrentes: cria um recorrente no mês passado
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
  const mp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-05`;
  await p.getByRole('button', { name: 'Novo lançamento' }).last().click();
  await p.getByRole('button', { name: 'Receita' }).click();
  await p.getByLabel('Valor em reais').fill('3800');
  await p.getByPlaceholder('Ex.: Salário').fill('Salário');
  await p.locator('input[type=date]').fill(mp);
  await p.getByRole('switch').click();
  await p.getByRole('button', { name: 'Adicionar', exact: true }).click(); await p.waitForTimeout(400);
  ok(await p.getByText('1 recorrente(s) do mês passado').isVisible(), 'faixa de recorrentes aparece');
  await p.screenshot({ path: `${out}/celular-recorrentes.png` });
  await p.getByRole('button', { name: 'Lançar' }).click(); await p.waitForTimeout(400);
  ok(!(await p.getByText('recorrente(s) do mês passado').isVisible().catch(() => false)), 'Lançar copia e a faixa some');
  ok(await p.getByText('+ R$ 3.800,00').first().isVisible(), 'salário copiado para este mês');

  // mês anterior
  await p.getByRole('button', { name: 'Mês anterior' }).click(); await p.waitForTimeout(200);
  ok(await p.getByText('voltar para o mês atual').isVisible(), 'navega para o mês anterior');

  // menu Mais
  await p.getByRole('button', { name: 'Mais' }).click();
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/celular-mais.png` });
  await p.getByRole('button', { name: /Backup/ }).click(); await p.waitForTimeout(500);
  ok(await p.locator('header h1').innerText() === 'Backup', 'Mais → Backup navega');

  // dívida
  await p.goto(base + '#/dividas'); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Adicionar dívida' }).first().click();
  await p.getByPlaceholder('Ex.: Banco X').fill('Cartão Teste');
  await p.getByPlaceholder('Ex.: 4,5').fill('12,5');
  ok(await p.getByText(/Equivale a 310,\d+% ao ano/).isVisible(), 'mostra juros anual equivalente');
  await p.getByRole('button', { name: 'Adicionar dívida' }).last().click();
  ok(await p.getByText('Informe o saldo devedor.').isVisible(), 'valida saldo da dívida');
  await p.getByRole('dialog').locator('input[inputmode=decimal]').first().fill('2.000');
  await p.getByRole('button', { name: 'Adicionar dívida' }).last().click(); await p.waitForTimeout(400);
  ok(await p.getByText('R$ 2.000,00').first().isVisible(), 'dívida criada com saldo 2.000');

  console.log('erros no console:', errs);
  process.exitCode = falhas || errs.length ? 1 : 0;
  await b.close();
})();
