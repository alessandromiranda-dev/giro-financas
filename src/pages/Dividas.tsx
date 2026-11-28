import { useState, type FormEvent } from 'react';
import { db } from '../db/db';
import { useInsights } from '../hooks';
import { brl } from '../domain/fluxo';
import { jurosAnual, ordenarDividas, simularQuitacao, somaMinimos, type Metodo } from '../domain/dividas';
import { NOMES_TIPO_DIVIDA, type Divida, type TipoDivida } from '../domain/tipos';
import { Campo, Secao } from '../components/ui';

const vazio = (): Divida => ({ credor: '', tipo: 'emprestimo_pessoal', saldo: 0, jurosMensal: 0, parcelaMinima: 0, emAtraso: false });

export default function Dividas() {
  const { dividas, resumo } = useInsights();
  const [form, setForm] = useState<Divida>(vazio());
  const [metodo, setMetodo] = useState<Metodo>('avalanche');
  const minimos = somaMinimos(dividas);
  const [orcamento, setOrcamento] = useState<number | null>(null);
  const orc = orcamento ?? Math.max(minimos + Math.max(resumo.sobra, 0), minimos);

  const ordem = ordenarDividas(dividas, metodo);
  const sim = { avalanche: simularQuitacao(dividas, 'avalanche', orc), bola_de_neve: simularQuitacao(dividas, 'bola_de_neve', orc) };
  const atual = sim[metodo];
  const economia = sim.bola_de_neve.totalJuros - sim.avalanche.totalJuros;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!form.credor || form.saldo <= 0) return;
    if (form.id) await db.dividas.put(form);
    else await db.dividas.add(form);
    setForm(vazio());
  }
  const set = <K extends keyof Divida>(k: K, v: Divida[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4">
      <Secao titulo={form.id ? 'Editar dívida' : 'Nova dívida'}>
        <form onSubmit={salvar} className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <Campo label="Credor"><input className="input" value={form.credor} onChange={(e) => set('credor', e.target.value)} placeholder="Ex.: Banco X" /></Campo>
          <Campo label="Tipo">
            <select className="input" value={form.tipo} onChange={(e) => set('tipo', e.target.value as TipoDivida)}>
              {Object.entries(NOMES_TIPO_DIVIDA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Campo>
          <Campo label="Saldo devedor (R$)"><input className="input" type="number" step="0.01" min="0" value={form.saldo || ''} onChange={(e) => set('saldo', Number(e.target.value))} /></Campo>
          <Campo label="Juros ao mês (%)"><input className="input" type="number" step="0.01" min="0" value={form.jurosMensal || ''} onChange={(e) => set('jurosMensal', Number(e.target.value))} /></Campo>
          <Campo label="Parcela mínima (R$)"><input className="input" type="number" step="0.01" min="0" value={form.parcelaMinima || ''} onChange={(e) => set('parcelaMinima', Number(e.target.value))} /></Campo>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={form.emAtraso} onChange={(e) => set('emAtraso', e.target.checked)} /> Em atraso</label>
          <div className="col-span-2 flex gap-2 md:col-span-6 md:justify-end">
            {form.id && <button type="button" className="btn-sec" onClick={() => setForm(vazio())}>Cancelar</button>}
            <button className="btn">{form.id ? 'Salvar' : 'Adicionar'}</button>
          </div>
        </form>
        <p className="text-xs text-slate-500">Não sabe os juros? Eles aparecem no contrato ou na fatura como "CET" ou "taxa de juros a.m.". O rotativo do cartão costuma passar de 10% a.m.</p>
      </Secao>

      <Secao
        titulo="Ordem sugerida de pagamento"
        extra={
          <div className="flex rounded-md bg-slate-100 p-0.5 text-sm">
            {(['avalanche', 'bola_de_neve'] as Metodo[]).map((m) => (
              <button key={m} onClick={() => setMetodo(m)} className={`rounded px-3 py-1 ${metodo === m ? 'bg-white shadow-sm font-medium' : 'text-slate-600'}`}>
                {m === 'avalanche' ? 'Avalanche' : 'Bola de neve'}
              </button>
            ))}
          </div>
        }
      >
        <p className="text-sm text-slate-600">
          {metodo === 'avalanche'
            ? 'Avalanche: paga primeiro a de MAIOR juros. É o método que economiza mais dinheiro.'
            : 'Bola de neve: paga primeiro a de MENOR saldo. Você quita dívidas mais rápido e ganha motivação.'}{' '}
          Em ambos, rotativo do cartão e cheque especial vêm primeiro.
        </p>
        <ol className="space-y-2">
          {ordem.map((d, i) => {
            const q = atual.quitacao.find((x) => x.credor === d.credor);
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">{i + 1}</span>
                <div className="flex-1">
                  <div className="font-medium">{d.credor} {d.emAtraso && <span className="ml-1 rounded bg-red-100 px-1 text-xs text-red-700">em atraso</span>}</div>
                  <div className="text-xs text-slate-500">
                    {NOMES_TIPO_DIVIDA[d.tipo]} · {d.jurosMensal}% a.m. ({jurosAnual(d.jurosMensal).toFixed(0)}% a.a.) · mínimo {brl(d.parcelaMinima)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{brl(d.saldo)}</div>
                  <div className="text-xs text-slate-500">{q ? `quitada no mês ${q.mes}` : '—'}</div>
                </div>
                <div className="text-xs">
                  <button className="text-sky-700 hover:underline" onClick={() => setForm(d)}>editar</button>
                  <button className="ml-2 text-red-600 hover:underline" onClick={() => db.dividas.delete(d.id!)}>excluir</button>
                </div>
              </li>
            );
          })}
          {ordem.length === 0 && <p className="text-sm text-slate-500">Nenhuma dívida cadastrada. 🎉</p>}
        </ol>
      </Secao>

      {ordem.length > 0 && (
        <Secao titulo="Simulação de quitação">
          <div className="flex flex-wrap items-end gap-3">
            <Campo label="Quanto posso pagar por mês, no total (R$)">
              <input className="input w-48" type="number" min="0" value={Math.round(orc)} onChange={(e) => setOrcamento(Number(e.target.value))} />
            </Campo>
            <span className="pb-2 text-xs text-slate-500">Soma dos mínimos: {brl(minimos)} · sobra do mês: {brl(resumo.sobra)}</span>
          </div>
          {atual.impossivel ? (
            <p className="rounded bg-red-50 p-3 text-sm text-red-800">
              Com {brl(orc)} por mês as dívidas não terminam, porque os juros crescem mais rápido que os pagamentos. Aumente o valor mensal ou renegocie (portabilidade, consignado, Desenrola).
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded bg-slate-50 p-3"><div className="text-xs text-slate-500">Livre das dívidas em</div><div className="text-xl font-semibold">{atual.meses} meses</div></div>
              <div className="rounded bg-slate-50 p-3"><div className="text-xs text-slate-500">Total de juros pagos</div><div className="text-xl font-semibold text-red-600">{brl(atual.totalJuros)}</div></div>
              <div className="rounded bg-slate-50 p-3"><div className="text-xs text-slate-500">Avalanche economiza vs. bola de neve</div><div className="text-xl font-semibold text-emerald-600">{brl(Math.max(economia, 0))}</div></div>
            </div>
          )}
        </Secao>
      )}
    </div>
  );
}
