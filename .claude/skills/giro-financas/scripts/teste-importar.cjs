// Bateria de importação de extrato (OFX e CSV): ler, conferir, mudar categoria, importar, repetir sem duplicar.
// Uso: GIRO_URL=... node teste-importar.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  let falhas = 0;
  const ok = (c, m) => { if (!c) falhas++; console.log(c ? 'OK  ' : 'FALHA', m); };
  const vis = (t, o) => p.getByText(t, o).first().isVisible().catch(() => false);
  const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';

  // datas no mês atual, para aparecerem em Lançamentos
  const hoje = new Date();
  const ym = `${hoje.getFullYear()}${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  const ofx = `OFXHEADER:100\nCHARSET:1252\n\n<OFX><SIGNONMSGSRSV1><SONRS><FI><ORG>Banco Teste</FI></SONRS></SIGNONMSGSRSV1><BANKTRANLIST>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>${ym}01<TRNAMT>3500.00<FITID>A1<MEMO>SALARIO EMPRESA X</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${ym}01<TRNAMT>-42.50<FITID>A2<MEMO>PADARIA SÃO JOÃO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>${ym}01<TRNAMT>-1200.00<FITID>A3<MEMO>PAGAMENTO FATURA CARTAO</STMTTRN>
</BANKTRANLIST></OFX>`;
  // grava em Windows-1252, como os bancos fazem ("Ã" = 0xC3)
  const ofxBytes = Buffer.from(ofx, 'latin1');
  const arquivo = (name, buffer) => ({ name, mimeType: 'application/octet-stream', buffer });
  const escolher = async (f) => { await p.getByLabel('Arquivo do extrato').setInputFiles(f); await p.waitForTimeout(400); };
  const botaoImportar = () => p.getByRole('button', { name: /^Importar \d+ lançamento/ });

  await p.goto(base); await p.waitForTimeout(500);
  await p.getByRole('link', { name: 'Lançamentos' }).click(); await p.waitForTimeout(500);
  await p.getByRole('link', { name: 'Importar extrato' }).click();
  await p.waitForFunction(() => document.querySelector('header h1')?.textContent === 'Importar extrato');
  ok(true, 'Lançamentos → Importar extrato abre a página');
  ok(await vis('Como baixar o extrato'), 'mostra como baixar o extrato');

  await escolher(arquivo('extrato.ofx', ofxBytes));
  ok(await vis('3 movimentações', { exact: false }), 'lê as 3 movimentações do OFX');
  ok(await vis('PADARIA SÃO JOÃO'), 'acentos do Windows-1252 aparecem certos');
  ok(await vis('fatura do cartão'), 'marca o pagamento da fatura');
  ok(await p.getByLabel('Importar PAGAMENTO FATURA CARTAO').isChecked() === false, 'fatura vem desmarcada');
  ok(await p.getByLabel('Categoria de SALARIO EMPRESA X').inputValue() === 'Salário', 'sugere Salário');
  await p.getByLabel('Categoria de PADARIA SÃO JOÃO').selectOption('Lazer');
  ok(await p.getByLabel('Categoria de PADARIA SÃO JOÃO').inputValue() === 'Lazer', 'deixa mudar a categoria');
  ok((await botaoImportar().innerText()).includes('Importar 2'), 'botão conta 2 lançamentos');
  await p.screenshot({ path: `${out}/celular-importar.png`, fullPage: true });

  await botaoImportar().click(); await p.waitForTimeout(400);
  ok(await vis('2 lançamento(s) importado(s).'), 'importa e confirma');

  await escolher(arquivo('extrato.ofx', ofxBytes));
  ok(await p.getByText('já lançado?').count() === 2, 'mesmo arquivo de novo: 2 marcados como já lançados');
  ok(await botaoImportar().isDisabled(), 'nada para importar de novo');

  await escolher(arquivo('foto.csv', Buffer.from('nome,idade\nAna,30')));
  ok(await p.getByRole('alert').isVisible(), 'avisa quando o arquivo não é extrato');

  // fatura do cartão em CSV (Nubank mostra compras como positivo; o app inverte sozinho)
  const d = `${ym.slice(0, 4)}-${ym.slice(4)}-02`;
  await escolher(arquivo('fatura.csv', Buffer.from(`date,title,amount\n${d},Netflix,55.90\n${d},Uber *Trip,23.10`)));
  ok(await vis('R$ 79,00') && await vis('Saídas'), 'CSV do cartão: R$ 79,00 em saídas');
  await p.getByRole('switch').click(); await p.waitForTimeout(200);
  ok(await p.getByText('+ R$ 55,90').isVisible(), 'inverter troca saídas por entradas');
  await p.getByRole('switch').click(); await p.waitForTimeout(200);
  ok(await p.getByLabel('Categoria de Netflix').inputValue() === 'Assinaturas', 'Netflix vira Assinaturas');
  await botaoImportar().click(); await p.waitForTimeout(400);

  await p.getByRole('link', { name: 'Ver' }).click();
  await p.waitForFunction(() => document.querySelector('header h1')?.textContent === 'Lançamentos');
  ok(await vis('PADARIA SÃO JOÃO') && await vis('Netflix') && await vis('SALARIO EMPRESA X'), 'importados aparecem em Lançamentos');
  ok(!(await vis('PAGAMENTO FATURA CARTAO')), 'fatura desmarcada não foi importada');

  // computador
  const pc = await b.newPage({ viewport: { width: 1280, height: 800 } });
  pc.on('pageerror', e => errs.push(e.message));
  await pc.goto(base + '#/importar'); await pc.waitForTimeout(600);
  await pc.getByLabel('Arquivo do extrato').setInputFiles(arquivo('extrato.ofx', ofxBytes)); await pc.waitForTimeout(400);
  ok(await pc.getByText('3 movimentações', { exact: false }).isVisible(), 'funciona no computador');
  await pc.screenshot({ path: `${out}/pc-importar.png`, fullPage: true });

  ok(errs.length === 0, 'sem erros no console ' + errs.join(' | '));
  await b.close();
  console.log(falhas ? `${falhas} falha(s)` : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
