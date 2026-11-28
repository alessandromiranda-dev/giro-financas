import { Repeat } from 'lucide-react';
import { brl } from '../domain/fluxo';
import { formatarData } from '../domain/pendencias';
import type { Lancamento } from '../domain/tipos';
import { IconeCategoria, nomeCurto } from './categorias';
import { useAbrirLancamento } from './NovoLancamento';

/** Uma linha da lista de lançamentos. Tocar abre a edição. */
export function LinhaLancamento({ lancamento: l, mostrarData = false }: { lancamento: Lancamento; mostrarData?: boolean }) {
  const abrir = useAbrirLancamento();
  const receita = l.tipo === 'receita';
  return (
    <li>
      <button onClick={() => abrir(l)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-slate-50">
        <IconeCategoria categoria={l.categoria} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-slate-800">{l.descricao}</div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="truncate">{nomeCurto(l.categoria)}</span>
            {mostrarData && <span className="shrink-0">· {formatarData(l.data).slice(0, 5)}</span>}
            {l.recorrente && <Repeat size={12} className="shrink-0 text-slate-400" aria-label="repete todo mês" />}
          </div>
        </div>
        <div className={`shrink-0 text-sm font-semibold tabular-nums ${receita ? 'text-emerald-600' : 'text-slate-800'}`}>
          {receita ? '+ ' : '− '}{brl(l.valor)}
        </div>
      </button>
    </li>
  );
}
