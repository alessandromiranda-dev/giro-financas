import { useState, type FormEvent } from 'react';
import { db } from '../db/db';
import { useDados } from '../hooks';
import { brl } from '../domain/fluxo';
import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA, type Lancamento, type TipoLancamento } from '../domain/tipos';
import { formatarData, hojeISO } from '../domain/pendencias';
import { Campo, Secao } from '../components/ui';

const vazio = (): Lancamento => ({ tipo: 'despesa', descricao: '', valor: 0, data: hojeISO(), categoria: 'Alimentação', recorrente: false });

export default function Lancamentos() {
  const { lancamentos } = useDados();
  const [form, setForm] = useState<Lancamento>(vazio());
  const categorias = form.tipo === 'receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!form.descricao || form.valor <= 0) return;
    if (form.id) await db.lancamentos.put(form);
    else await db.lancamentos.add(form);
    setForm({ ...vazio(), tipo: form.tipo, categoria: form.categoria });
  }

  /** Copia lançamentos recorrentes do mês passado para o mês atual. */
  async function copiarRecorrentes() {
    const hoje = hojeISO();
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    const mesPassado = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const mesAtual = hoje.slice(0, 7);
    const doMesAtual = lancamentos.filter((l) => l.data.startsWith(mesAtual));
    const novos = lancamentos
      .filter((l) => l.recorrente && l.data.startsWith(mesPassado))
      .filter((l) => !doMesAtual.some((a) => a.descricao === l.descricao && a.valor === l.valor))
      .map(({ id: _id, ...l }) => ({ ...l, data: mesAtual + l.data.slice(7) }));
    await db.lancamentos.bulkAdd(novos);
    alert(`${novos.length} lançamento(s) recorrente(s) copiados para este mês.`);
  }

  const set = <K extends keyof Lancamento>(k: K, v: Lancamento[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4">
      <Secao titulo={form.id ? 'Editar lançamento' : 'Novo lançamento'}>
        <form onSubmit={salvar} className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <Campo label="Tipo">
            <select className="input" value={form.tipo} onChange={(e) => {
              const tipo = e.target.value as TipoLancamento;
              setForm((f) => ({ ...f, tipo, categoria: (tipo === 'receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA)[0] }));
            }}>
              <option value="despesa">Despesa</option>
              <option value="receita">Receita</option>
            </select>
          </Campo>
          <div className="col-span-2">
            <Campo label="Descrição">
              <input className="input" value={form.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder="Ex.: Mercado" />
            </Campo>
          </div>
          <Campo label="Valor (R$)">
            <input className="input" type="number" step="0.01" min="0" value={form.valor || ''} onChange={(e) => set('valor', Number(e.target.value))} />
          </Campo>
          <Campo label="Data">
            <input className="input" type="date" value={form.data} onChange={(e) => set('data', e.target.value)} />
          </Campo>
          <Campo label="Categoria">
            <select className="input" value={form.categoria} onChange={(e) => set('categoria', e.target.value)}>
              {categorias.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Campo>
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.recorrente} onChange={(e) => set('recorrente', e.target.checked)} />
            Repete todo mês (salário, aluguel, assinatura...)
          </label>
          <div className="col-span-2 flex gap-2 md:col-span-4 md:justify-end">
            {form.id && <button type="button" className="btn-sec" onClick={() => setForm(vazio())}>Cancelar</button>}
            <button className="btn">{form.id ? 'Salvar' : 'Adicionar'}</button>
          </div>
        </form>
      </Secao>

      <Secao titulo="Histórico" extra={<button className="btn-sec" onClick={copiarRecorrentes}>Copiar recorrentes do mês passado</button>}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr><th className="th">Data</th><th className="th">Descrição</th><th className="th">Categoria</th><th className="th text-right">Valor</th><th className="th" /></tr>
            </thead>
            <tbody>
              {lancamentos.map((l) => (
                <tr key={l.id}>
                  <td className="td">{formatarData(l.data)}</td>
                  <td className="td">{l.descricao} {l.recorrente && <span className="ml-1 rounded bg-slate-100 px-1 text-xs">recorrente</span>}</td>
                  <td className="td">{l.categoria}</td>
                  <td className={`td text-right font-medium ${l.tipo === 'receita' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {l.tipo === 'receita' ? '+' : '−'} {brl(l.valor)}
                  </td>
                  <td className="td whitespace-nowrap text-right">
                    <button className="text-xs text-sky-700 hover:underline" onClick={() => setForm(l)}>editar</button>
                    <button className="ml-2 text-xs text-red-600 hover:underline" onClick={() => db.lancamentos.delete(l.id!)}>excluir</button>
                  </td>
                </tr>
              ))}
              {lancamentos.length === 0 && <tr><td className="td text-slate-500" colSpan={5}>Nenhum lançamento ainda.</td></tr>}
            </tbody>
          </table>
        </div>
      </Secao>
    </div>
  );
}
