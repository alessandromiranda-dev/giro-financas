import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, FileUp, Plus, Receipt, Repeat } from 'lucide-react';
import { db } from '../db/db';
import { useDados } from '../hooks';
import { brl, mesDe, resumoDoMes, rotuloMes, somarMeses } from '../domain/fluxo';
import { hojeISO } from '../domain/pendencias';
import type { Lancamento } from '../domain/tipos';
import { Segmentado, Vazio } from '../components/ui';
import { LinhaLancamento } from '../components/LinhaLancamento';
import { useAbrirLancamento } from '../components/NovoLancamento';

type Filtro = 'todos' | 'receita' | 'despesa';

/** Só a primeira letra maiúscula ("novembro de 2026" → "Novembro de 2026"). */
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** "2026-11-20" → "Sexta-feira, 20 de nov." */
function rotuloDia(data: string) {
  const [a, m, d] = data.split('-').map(Number);
  return maiuscula(new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' }));
}

export default function Lancamentos() {
  const { lancamentos, carregando } = useDados();
  const abrir = useAbrirLancamento();
  const mesAtual = mesDe(hojeISO());
  const [mes, setMes] = useState(mesAtual);
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const resumo = resumoDoMes(lancamentos, mes);
  const doMes = lancamentos.filter((l) => mesDe(l.data) === mes && (filtro === 'todos' || l.tipo === filtro));

  // agrupa por dia (a lista já vem do mais novo para o mais antigo)
  const dias: { data: string; itens: Lancamento[] }[] = [];
  for (const l of doMes) {
    const ultimo = dias[dias.length - 1];
    if (ultimo?.data === l.data) ultimo.itens.push(l);
    else dias.push({ data: l.data, itens: [l] });
  }

  // Recorrentes do mês passado que ainda não foram lançados neste mês
  const mesPassado = somarMeses(mesAtual, -1);
  const doMesAtual = lancamentos.filter((l) => mesDe(l.data) === mesAtual);
  const recorrentesPendentes = lancamentos
    .filter((l) => l.recorrente && mesDe(l.data) === mesPassado)
    .filter((l) => !doMesAtual.some((a) => a.descricao === l.descricao && a.valor === l.valor));

  async function copiarRecorrentes() {
    await db.lancamentos.bulkAdd(recorrentesPendentes.map(({ id: _id, ...l }) => ({ ...l, data: mesAtual + l.data.slice(7), lancadoEm: Date.now() })));
  }

  return (
    <div className="space-y-4">
      {/* Seletor de mês e resumo */}
      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <button aria-label="Mês anterior" className="rounded-full p-2 text-slate-500 hover:bg-slate-100" onClick={() => setMes((m) => somarMeses(m, -1))}>
            <ChevronLeft size={20} />
          </button>
          <div className="text-center">
            <div className="text-base font-semibold text-slate-800">{maiuscula(rotuloMes(mes))}</div>
            {mes !== mesAtual && (
              <button className="text-xs font-medium text-emerald-700 hover:underline" onClick={() => setMes(mesAtual)}>voltar para o mês atual</button>
            )}
          </div>
          <button aria-label="Próximo mês" className="rounded-full p-2 text-slate-500 hover:bg-slate-100" onClick={() => setMes((m) => somarMeses(m, 1))}>
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="grid grid-cols-3 divide-x divide-slate-100 text-center">
          <div>
            <div className="text-xs text-slate-500">Entrou</div>
            <div className="text-sm font-semibold tabular-nums text-emerald-600 md:text-base">{brl(resumo.receitas)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Saiu</div>
            <div className="text-sm font-semibold tabular-nums text-rose-600 md:text-base">{brl(resumo.despesas)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Saldo</div>
            <div className={`text-sm font-semibold tabular-nums md:text-base ${resumo.sobra >= 0 ? 'text-slate-800' : 'text-rose-600'}`}>{brl(resumo.sobra)}</div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmentado
          valor={filtro}
          onMudar={setFiltro}
          opcoes={[
            { valor: 'todos', rotulo: 'Todos' },
            { valor: 'receita', rotulo: 'Entradas' },
            { valor: 'despesa', rotulo: 'Saídas' },
          ]}
        />
        <div className="flex gap-2">
          <Link to="/importar" className="btn-sec h-9 px-3">
            <FileUp size={16} /> Importar extrato
          </Link>
          <button className="btn hidden h-9 px-3 md:inline-flex" onClick={() => abrir()}>
            <Plus size={16} /> Novo
          </button>
        </div>
      </div>

      {mes === mesAtual && recorrentesPendentes.length > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-sky-50/70 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700"><Repeat size={18} /></span>
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-medium text-slate-800">{recorrentesPendentes.length} recorrente(s) do mês passado</div>
            <div className="truncate text-xs text-slate-500">{recorrentesPendentes.map((l) => l.descricao).join(', ')}</div>
          </div>
          <button className="btn h-9 shrink-0 px-3" onClick={copiarRecorrentes}>Lançar</button>
        </div>
      )}

      {!carregando && dias.length === 0 ? (
        <Vazio
          icone={Receipt}
          titulo={`Nada em ${rotuloMes(mes, false)}`}
          texto={filtro === 'todos' ? 'Registre o que entrou e o que saiu para acompanhar seu mês.' : 'Nenhum lançamento deste tipo no mês.'}
          acao={<button className="btn" onClick={() => abrir()}><Plus size={16} /> Novo lançamento</button>}
        />
      ) : (
        <div className="card overflow-hidden p-0 md:p-0">
          {dias.map(({ data, itens }) => {
            const saldoDia = itens.reduce((s, l) => s + (l.tipo === 'receita' ? l.valor : -l.valor), 0);
            return (
              <section key={data} className="border-t border-slate-100 first:border-t-0">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-2 text-xs font-medium text-slate-500">
                  <span>{rotuloDia(data)}</span>
                  <span className="tabular-nums">{saldoDia >= 0 ? '+ ' : '− '}{brl(Math.abs(saldoDia))}</span>
                </div>
                <ul className="divide-y divide-slate-100 px-2">
                  {itens.map((l) => <LinhaLancamento key={l.id} lancamento={l} />)}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
