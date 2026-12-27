// Grava dados de exemplo no app e tira prints de todas as telas (celular e computador).
// Uso: GIRO_URL=http://localhost:4173/giro-financas/ [ESCURO=1] node seed-e-prints.cjs <pasta-saida>
const { chromium, devices } = require('playwright');
const out = process.argv[2] || '.';
const base = process.env.GIRO_URL || 'http://localhost:4173/giro-financas/';
const esquema = process.env.ESCURO ? 'dark' : 'light';
const hoje = new Date(); const m = (d) => { const x = new Date(hoje.getFullYear(), hoje.getMonth() - d, 1); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}`; };
const L = [];
for (let k = 0; k < 4; k++) {
  const mm = m(k);
  L.push({ tipo:'receita', descricao:'Salário', valor:3800, data:`${mm}-05`, categoria:'Salário', recorrente:true });
  L.push({ tipo:'receita', descricao:'Freela site', valor:600 + k*90, data:`${mm}-18`, categoria:'Freelance', recorrente:false });
  L.push({ tipo:'despesa', descricao:'Aluguel', valor:1200, data:`${mm}-06`, categoria:'Moradia', recorrente:true });
  L.push({ tipo:'despesa', descricao:'Mercado', valor:640 + k*35, data:`${mm}-09`, categoria:'Alimentação', recorrente:false });
  L.push({ tipo:'despesa', descricao:'Uber / ônibus', valor:210, data:`${mm}-12`, categoria:'Transporte', recorrente:false });
  L.push({ tipo:'despesa', descricao:'Internet + luz', valor:260, data:`${mm}-10`, categoria:'Contas (luz/água/internet)', recorrente:true });
  L.push({ tipo:'despesa', descricao:'Streaming', valor:55.9, data:`${mm}-15`, categoria:'Assinaturas', recorrente:true });
  L.push({ tipo:'despesa', descricao:'Bar com amigos', valor: k===0 ? 380 : 120, data:`${mm}-20`, categoria:'Lazer', recorrente:false });
}
const D = [
  { credor:'Cartão Nubank', tipo:'cartao_rotativo', saldo:2350, jurosMensal:14.5, parcelaMinima:350, emAtraso:false },
  { credor:'Empréstimo Banco X', tipo:'emprestimo_pessoal', saldo:5400, jurosMensal:4.2, parcelaMinima:420, emAtraso:false },
  { credor:'Loja Y crediário', tipo:'outros', saldo:780, jurosMensal:6, parcelaMinima:130, emAtraso:true },
];
const P = [{ orgao:'Serasa', credor:'Operadora Z', valor:420, vencimento:'2021-03-10', inclusao:'2021-05-02', ultimaConsulta:'2026-09-01', reconhece:true, observacoes:'' }];
const M = [
  { nome:'Viagem para o Nordeste', icone:'✈️', valorAlvo:6000, prazo:`${m(-10)}-20`, aportes:[{data:`${m(3)}-10`,valor:1500},{data:`${m(1)}-10`,valor:400},{data:`${m(0)}-08`,valor:300}], criadaEm:`${m(3)}-10` },
  { nome:'Celular novo', icone:'📱', valorAlvo:2500, prazo:`${m(1)}-30`, aportes:[{data:`${m(2)}-05`,valor:900}], criadaEm:`${m(2)}-05` },
  { nome:'Curso de inglês', icone:'🎓', valorAlvo:1200, aportes:[{data:`${m(3)}-01`,valor:1200}], criadaEm:`${m(3)}-01` },
];
const PAGINAS = [['investir','/investir'],['metas','/metas'],['contas','/contas'],['inicio','/'],['lancamentos','/lancamentos'],['dividas','/dividas'],['sobras','/insights'],['pendencias','/pendencias'],['juridico','/juridico'],['backup','/backup']];
(async () => {
  const b = await chromium.launch();
  for (const [modo, ctxOpts] of [['celular', devices['iPhone 13']], ['desktop', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }]]) {
    const ctx = await b.newContext({ ...ctxOpts, serviceWorkers: 'block', colorScheme: esquema });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(800);
    await p.evaluate(async ({ L, D, P, M }) => {
      const db = await new Promise((r, j) => { const q = indexedDB.open('giro-financas'); q.onsuccess = () => r(q.result); q.onerror = j; });
      await new Promise((r) => { const t = db.transaction(['lancamentos','dividas','pendencias','config','metas'], 'readwrite');
        ['lancamentos','dividas','pendencias','config','metas'].forEach(s => t.objectStore(s).clear()); M.forEach(x => t.objectStore('metas').add(x));
        L.forEach(x => t.objectStore('lancamentos').add(x)); D.forEach(x => t.objectStore('dividas').add(x)); P.forEach(x => t.objectStore('pendencias').add(x));
        t.objectStore('config').add({ id:1, reservaAtual:1500, mesesReserva:6, contas:[{uid:'c1',nome:'Banco Azul',tipo:'conta',saldo:1840.5,em:Date.now()},{uid:'c2',nome:'Banco Verde',tipo:'conta',saldo:-120.3,em:Date.now()},{uid:'c3',nome:'Carteira',tipo:'dinheiro',saldo:85,em:Date.now()},{uid:'c4',nome:'Poupança',tipo:'guardado',saldo:1500,em:Date.now()}] }); t.oncomplete = r; });
      db.close();
    }, { L, D, P, M });
    await p.reload(); await p.waitForTimeout(800);
    for (const [nome, rota] of PAGINAS) {
      await p.goto(base + '#' + rota); await p.reload(); await p.waitForTimeout(1000);
      await p.screenshot({ path: `${out}/${modo}-${nome}.png`, fullPage: modo === 'celular' ? false : true });
    }
    console.log(modo, 'erros:', errs);
    await ctx.close();
  }
  await b.close();
})();
