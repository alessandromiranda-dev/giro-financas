import { useState, type FormEvent } from 'react';
import { Calculator, Landmark, ListOrdered, PartyPopper, Plus, Trash2 } from 'lucide-react';
import { db } from '../db/db';
import { useInsights } from '../hooks';
import { brl, lerValor, valorParaTexto } from '../domain/fluxo';
import { jurosAnual, ordenarDividas, simularQuitacao, somaMinimos, type Metodo } from '../domain/dividas';
import { NOMES_TIPO_DIVIDA, type Divida, type TipoDivida } from '../domain/tipos';
import { Campo, Interruptor, Painel, Secao, Segmentado, Vazio } from '../components/ui';

const vazio = (): Divida => ({ credor: '', tipo: 'emprestimo_pessoal', saldo: 0, jurosMensal: 0, parcelaMinima: 0, emAtraso: false });

/** Cor do selo de juros: quanto mais caro, mais forte. */
const corJuros = (j: number) => (j >= 8 ? 'bg-red-100 text-red-700' : j >= 3 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600');

const fmtPct = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export default function Dividas() {
  const { dividas, resumo, carregando } = useInsights();
  const [editando, setEditando] = useState<Divida | null>(null);
  const [metodo, setMetodo] = useState<Metodo>('avalanche');
  const minimos = somaMinimos(dividas);
  // sugestão automática: mínimos + sobra do mês; vira o que a pessoa digitar
  const sugerido = Math.max(minimos + Math.max(resumo.sobra, 0), minimos);
  const [orcTexto, setOrcTexto] = useState<string | null>(null);
  const orc = orcTexto !== null ? lerValor(orcTexto) : sugerido;

  const ordem = ordenarDividas(dividas, metodo);
  const sim = { avalanche: simularQuitacao(dividas, 'avalanche', orc), bola_de_neve: simularQuitacao(dividas, 'bola_de_neve', orc) };
  const atual = sim[metodo];
  const economia = sim.bola_de_neve.totalJuros - sim.avalanche.totalJuros;
  const total = dividas.reduce((s, d) => s + d.saldo, 0);

  const botaoNova = <button className="btn" onClick={() => setEditando(vazio())}><Plus size={16} /> Adicionar dívida</button>;

  return (
    <div className="space-y-4 md:space-y-6">
      {!carregando && dividas.length === 0 ? (
        <Vazio icone={PartyPopper} titulo="Nenhuma dívida cadastrada" texto="Cadastre empréstimos, cartão e crediários para o Giro mostrar qual pagar primeiro e quando você fica livre." acao={botaoNova} />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
            <div className="card col-span-2 md:col-span-1">
              <div className="text-xs font-medium text-slate-500">Total devido</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{brl(total)}</div>
            </div>
            <div className="card">
              <div className="text-xs font-medium text-slate-500">Mínimo por mês</div>
              <div className="mt-1 text-lg font-semibold tabular-nums text-slate-800">{brl(minimos)}</div>
            </div>
            <div className="card">
              <div className="text-xs font-medium text-slate-500">Livre em</div>
              <div className={`mt-1 text-lg font-semibold ${atual.impossivel ? 'text-red-600' : 'text-emerald-700'}`}>
                {atual.impossivel ? 'nunca, no ritmo atual' : `${atual.meses} meses`}
              </div>
            </div>
          </section>

          <Secao titulo="Ordem de pagamento" icone={ListOrdered} extra={<div className="hidden md:block">{botaoNova}</div>}>
            <Segmentado
              cheio
              valor={metodo}
              onMudar={setMetodo}
              opcoes={[{ valor: 'avalanche', rotulo: 'Avalanche' }, { valor: 'bola_de_neve', rotulo: 'Bola de neve' }]}
            />
            <p className="text-sm text-slate-600">
              {metodo === 'avalanche'
                ? 'Paga primeiro a de maior juros. É o método que economiza mais dinheiro.'
                : 'Paga primeiro a de menor saldo. Você quita dívidas mais rápido e ganha motivação.'}{' '}
              Nos dois, rotativo do cartão e cheque especial vêm primeiro.
            </p>
            <ol className="space-y-2">
              {ordem.map((d, i) => {
                const q = atual.quitacao.find((x) => x.credor === d.credor);
                return (
                  <li key={d.id}>
                    <button onClick={() => setEditando(d)} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50/30">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i === 0 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-slate-800">{d.credor}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className={`chip ${corJuros(d.jurosMensal)}`}>{fmtPct(d.jurosMensal)}% a.m.</span>
                          {d.emAtraso && <span className="chip bg-red-600 text-white">em atraso</span>}
                          <span className="text-xs text-slate-500">{NOMES_TIPO_DIVIDA[d.tipo]}</span>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-semibold tabular-nums text-slate-900">{brl(d.saldo)}</div>
                        <div className="text-xs text-slate-500">{q ? `quitada no mês ${q.mes}` : `mín. ${brl(d.parcelaMinima)}`}</div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="md:hidden">{botaoNova}</div>
          </Secao>

          <Secao titulo="Simulação de quitação" icone={Calculator}>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-60">
                <Campo label="Quanto posso pagar por mês, no total">
                  <input className="input tabular-nums" inputMode="decimal" value={orcTexto ?? valorParaTexto(Math.round(sugerido))} onChange={(e) => setOrcTexto(e.target.value)} />
                </Campo>
              </div>
              <span className="pb-3 text-xs text-slate-500">Soma dos mínimos: {brl(minimos)} · sobra do mês: {brl(resumo.sobra)}</span>
            </div>
            {atual.impossivel ? (
              <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                Com {brl(orc)} por mês as dívidas não terminam, porque os juros crescem mais rápido que os pagamentos. Aumente o valor mensal ou renegocie (portabilidade, consignado, Desenrola).
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">Livre das dívidas em</div><div className="text-xl font-semibold">{atual.meses} meses</div></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">Total de juros pagos</div><div className="text-xl font-semibold tabular-nums text-rose-600">{brl(atual.totalJuros)}</div></div>
                <div className="rounded-xl bg-emerald-50 p-3"><div className="text-xs text-emerald-800">Avalanche economiza</div><div className="text-xl font-semibold tabular-nums text-emerald-700">{brl(Math.max(economia, 0))}</div></div>
              </div>
            )}
          </Secao>
        </>
      )}

      <Painel aberto={editando !== null} onFechar={() => setEditando(null)} titulo={editando?.id ? 'Editar dívida' : 'Nova dívida'}>
        {editando && <FormDivida key={editando.id ?? 'nova'} inicial={editando} onPronto={() => setEditando(null)} />}
      </Painel>
    </div>
  );
}

function FormDivida({ inicial, onPronto }: { inicial: Divida; onPronto: () => void }) {
  const [form, setForm] = useState(inicial);
  const [saldo, setSaldo] = useState(valorParaTexto(inicial.saldo));
  const [juros, setJuros] = useState(inicial.jurosMensal ? String(inicial.jurosMensal).replace('.', ',') : '');
  const [minimo, setMinimo] = useState(valorParaTexto(inicial.parcelaMinima));
  const [erro, setErro] = useState('');
  const set = <K extends keyof Divida>(k: K, v: Divida[K]) => setForm((f) => ({ ...f, [k]: v }));
  const j = lerValor(juros);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const final = { ...form, credor: form.credor.trim(), saldo: lerValor(saldo), jurosMensal: j, parcelaMinima: lerValor(minimo) };
    if (!final.credor) return setErro('Informe o credor.');
    if (final.saldo <= 0) return setErro('Informe o saldo devedor.');
    if (final.id) await db.dividas.put(final);
    else await db.dividas.add(final);
    onPronto();
  }

  async function excluir() {
    if (!form.id || !confirm(`Excluir a dívida com ${form.credor}?`)) return;
    await db.dividas.delete(form.id);
    onPronto();
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Campo label="Credor">
        <input className="input" autoFocus value={form.credor} onChange={(e) => set('credor', e.target.value)} placeholder="Ex.: Banco X" />
      </Campo>
      <Campo label="Tipo">
        <select className="input" value={form.tipo} onChange={(e) => set('tipo', e.target.value as TipoDivida)}>
          {Object.entries(NOMES_TIPO_DIVIDA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Saldo devedor (R$)"><input className="input tabular-nums" inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} placeholder="0,00" /></Campo>
        <Campo label="Parcela mínima (R$)"><input className="input tabular-nums" inputMode="decimal" value={minimo} onChange={(e) => setMinimo(e.target.value)} placeholder="0,00" /></Campo>
      </div>
      <Campo label="Juros ao mês (%)">
        <input className="input tabular-nums" inputMode="decimal" value={juros} onChange={(e) => setJuros(e.target.value)} placeholder="Ex.: 4,5" />
      </Campo>
      <p className="-mt-2 text-xs text-slate-500">
        {j > 0 ? `Equivale a ${fmtPct(jurosAnual(j))}% ao ano. ` : ''}
        Está no contrato ou na fatura como "taxa de juros a.m." ou "CET". O rotativo do cartão costuma passar de 10% ao mês.
      </p>
      <Interruptor ligado={form.emAtraso} onMudar={(v) => set('emAtraso', v)}>
        <span className="font-medium">Em atraso</span>
      </Interruptor>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div className="flex gap-2 pt-1">
        {form.id && <button type="button" className="btn-perigo" onClick={excluir} aria-label="Excluir dívida"><Trash2 size={16} /></button>}
        <button className="btn flex-1"><Landmark size={16} /> {form.id ? 'Salvar alterações' : 'Adicionar dívida'}</button>
      </div>
    </form>
  );
}
