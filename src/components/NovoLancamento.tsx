import { createContext, useCallback, useContext, useState, type FormEvent, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { useDados } from '../hooks';
import { db } from '../db/db';
import { lerValor, valorParaTexto } from '../domain/fluxo';
import { hojeISO } from '../domain/pendencias';
import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA, type Lancamento, type TipoLancamento } from '../domain/tipos';
import { Campo, Interruptor, Painel, Segmentado } from './ui';
import { IconeCategoria, nomeCurto } from './categorias';

type Abrir = (lancamento?: Lancamento) => void;
const Contexto = createContext<Abrir>(() => {});

/** Abre o formulário de lançamento. Sem argumento, cria um novo; com um lançamento, edita. */
export const useAbrirLancamento = () => useContext(Contexto);

const novo = (tipo: TipoLancamento = 'despesa'): Lancamento => ({
  tipo,
  descricao: '',
  valor: 0,
  data: hojeISO(),
  categoria: (tipo === 'receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA)[0],
  recorrente: false,
});

export function ProvedorLancamento({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [inicial, setInicial] = useState<Lancamento>(novo());
  const abrir = useCallback<Abrir>((l) => {
    setInicial(l ?? novo());
    setAberto(true);
  }, []);
  const fechar = useCallback(() => setAberto(false), []);

  return (
    <Contexto.Provider value={abrir}>
      {children}
      <Painel aberto={aberto} onFechar={fechar} titulo={inicial.id ? 'Editar lançamento' : 'Novo lançamento'}>
        <Formulario key={inicial.id ?? 'novo'} inicial={inicial} onPronto={fechar} />
      </Painel>
    </Contexto.Provider>
  );
}

function Formulario({ inicial, onPronto }: { inicial: Lancamento; onPronto: () => void }) {
  const [form, setForm] = useState<Lancamento>(inicial);
  const [valorTexto, setValorTexto] = useState(valorParaTexto(inicial.valor));
  const [erro, setErro] = useState('');
  const set = <K extends keyof Lancamento>(k: K, v: Lancamento[K]) => setForm((f) => ({ ...f, [k]: v }));
  const categorias = form.tipo === 'receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;
  const receita = form.tipo === 'receita';
  const contas = useDados().config.contas ?? [];
  // lançamento novo já vem na primeira conta; quem edita vê o que foi escolhido antes
  const conta = contas.some((c) => c.uid === form.conta) ? form.conta! : !form.id && form.conta === undefined ? contas[0]?.uid ?? '' : '';

  function mudarTipo(tipo: TipoLancamento) {
    setForm((f) => ({ ...f, tipo, categoria: (tipo === 'receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA)[0] }));
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const valor = lerValor(valorTexto);
    if (valor <= 0) return setErro('Informe um valor maior que zero.');
    const final = { ...form, valor, descricao: form.descricao.trim() || nomeCurto(form.categoria), conta: conta || undefined, lancadoEm: form.lancadoEm ?? Date.now() };
    if (final.id) await db.lancamentos.put(final);
    else await db.lancamentos.add(final);
    onPronto();
  }

  async function excluir() {
    if (!form.id || !confirm(`Excluir "${form.descricao}"?`)) return;
    await db.lancamentos.delete(form.id);
    onPronto();
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Segmentado
        cheio
        valor={form.tipo}
        onMudar={mudarTipo}
        opcoes={[
          { valor: 'despesa', rotulo: 'Despesa', ativo: 'text-red-600' },
          { valor: 'receita', rotulo: 'Receita', ativo: 'text-emerald-700' },
        ]}
      />

      <label className="block text-center">
        <span className="label">Valor</span>
        <span className={`flex items-baseline justify-center gap-2 ${receita ? 'text-emerald-700' : 'text-red-600'}`}>
          <span className="text-xl font-semibold">R$</span>
          {/* o texto invisível define a largura; o campo fica posicionado por cima */}
          <span className="relative inline-block text-3xl font-bold tabular-nums">
            <span className="invisible whitespace-pre px-0.5" aria-hidden="true">{valorTexto || '0,00'}</span>
            <input
              autoFocus
              inputMode="decimal"
              placeholder="0,00"
              value={valorTexto}
              onChange={(e) => { setValorTexto(e.target.value); setErro(''); }}
              className="absolute inset-0 w-full bg-transparent text-center outline-none placeholder:text-slate-300"
              aria-label="Valor em reais"
            />
          </span>
        </span>
        {erro && <span className="mt-1 block text-xs text-red-600">{erro}</span>}
      </label>

      <div>
        <span className="label">Categoria</span>
        <div className="grid grid-cols-4 gap-1.5">
          {categorias.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => set('categoria', c)}
              aria-pressed={form.categoria === c}
              className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-1.5 text-[11px] leading-tight ${
                form.categoria === c ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              <IconeCategoria categoria={c} tamanho="p" />
              <span className="w-full truncate text-center">{nomeCurto(c)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-3">
        <div className="col-span-3">
          <Campo label="Descrição">
            <input className="input" value={form.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder={`Ex.: ${receita ? 'Salário' : 'Mercado'}`} />
          </Campo>
        </div>
        <div className="col-span-2">
          <Campo label="Data">
            <input className="input px-2" type="date" value={form.data} onChange={(e) => set('data', e.target.value)} required />
          </Campo>
        </div>
      </div>

      {contas.length > 0 && (
        <Campo label={receita ? 'Entrou em' : 'Saiu de'}>
          <select className="input" value={conta} onChange={(e) => set('conta', e.target.value)}>
            {contas.map((c) => <option key={c.uid} value={c.uid}>{c.nome}</option>)}
            <option value="">Nenhuma (não mexe no saldo)</option>
          </select>
        </Campo>
      )}

      <Interruptor ligado={form.recorrente} onMudar={(v) => set('recorrente', v)}>
        <span className="font-medium">Repete todo mês</span>
        <span className="block text-xs text-slate-500">Salário, aluguel, assinaturas…</span>
      </Interruptor>

      <div className="flex gap-2 pt-1">
        {form.id && (
          <button type="button" className="btn-perigo" onClick={excluir} aria-label="Excluir lançamento">
            <Trash2 size={16} />
          </button>
        )}
        <button className="btn flex-1">{form.id ? 'Salvar alterações' : 'Adicionar'}</button>
      </div>
    </form>
  );
}
