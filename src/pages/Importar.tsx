import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, CircleCheck, FileUp, Info, ListChecks } from 'lucide-react';
import { db } from '../db/db';
import { useDados } from '../hooks';
import { brl } from '../domain/fluxo';
import {
  decodificar, inverterSinais, lerExtrato, prepararImportacao, type ItemPrevia, type LeituraExtrato,
} from '../domain/extrato';
import { CATEGORIAS_DESPESA, CATEGORIAS_RECEITA } from '../domain/tipos';
import { Interruptor, Secao } from '../components/ui';
import { IconeCategoria, nomeCurto } from '../components/categorias';

/** "2026-11-06" → "06/11" */
const diaMes = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

export default function Importar() {
  const { lancamentos } = useDados();
  const entrada = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState('');
  const [leitura, setLeitura] = useState<LeituraExtrato | null>(null);
  const [invertido, setInvertido] = useState(false);
  const [itens, setItens] = useState<ItemPrevia[]>([]);
  const [erro, setErro] = useState('');
  const [importados, setImportados] = useState<number | null>(null);

  function preparar(l: LeituraExtrato, inverter: boolean) {
    setItens(prepararImportacao(inverter ? inverterSinais(l) : l, lancamentos));
  }

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setErro(''); setImportados(null); setLeitura(null); setItens([]); setInvertido(false);
    try {
      const l = lerExtrato(decodificar(new Uint8Array(await f.arrayBuffer())));
      setArquivo(f.name);
      setLeitura(l);
      preparar(l, false);
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não consegui ler este arquivo.');
    }
  }

  function inverter(v: boolean) {
    setInvertido(v);
    if (leitura) preparar(leitura, v);
  }

  const mudar = (i: number, m: Partial<ItemPrevia>) => setItens((lista) => lista.map((it, j) => (j === i ? { ...it, ...m } : it)));
  const mudarCategoria = (i: number, categoria: string) =>
    setItens((lista) => lista.map((it, j) => (j === i ? { ...it, lancamento: { ...it.lancamento, categoria } } : it)));
  const marcarTodos = (v: boolean) => setItens((lista) => lista.map((it) => ({ ...it, marcado: v })));

  const escolhidos = itens.filter((i) => i.marcado);
  const entradas = escolhidos.filter((i) => i.lancamento.tipo === 'receita').reduce((s, i) => s + i.lancamento.valor, 0);
  const saidas = escolhidos.filter((i) => i.lancamento.tipo === 'despesa').reduce((s, i) => s + i.lancamento.valor, 0);
  const repetidos = itens.filter((i) => i.repetido).length;

  async function importar() {
    await db.lancamentos.bulkAdd(escolhidos.map((i) => i.lancamento));
    setImportados(escolhidos.length);
    setLeitura(null);
    setItens([]);
  }

  return (
    <div className="space-y-4">
      {importados !== null && (
        <div className="card flex items-center gap-3 border-emerald-200 bg-emerald-50/70">
          <CircleCheck className="shrink-0 text-emerald-600" size={22} />
          <div className="flex-1 text-sm text-slate-700">
            <strong>{importados} lançamento(s) importado(s).</strong> Já aparecem nos seus lançamentos e no resumo do mês.
          </div>
          <Link to="/lancamentos" className="btn h-9 shrink-0 px-3">Ver</Link>
        </div>
      )}

      <Secao titulo="Escolha o arquivo do extrato" icone={FileUp}>
        <p className="text-sm text-slate-600">
          Funciona com <strong>OFX</strong> (o melhor, quase todo banco tem) e <strong>CSV</strong>. O arquivo é lido aqui mesmo, no seu aparelho: nada é enviado para fora.
        </p>
        <input ref={entrada} type="file" accept=".ofx,.qfx,.csv,.txt,text/csv,application/x-ofx" className="hidden" onChange={escolher} aria-label="Arquivo do extrato" />
        <button className="btn w-full md:w-auto" onClick={() => entrada.current?.click()}>
          <FileUp size={18} /> {leitura ? 'Escolher outro arquivo' : 'Escolher arquivo'}
        </button>
        {erro && (
          <p role="alert" className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
            {erro} Confira se baixou o extrato em OFX ou CSV.
          </p>
        )}
      </Secao>

      {leitura && (
        <Secao
          titulo="Confira antes de importar"
          icone={ListChecks}
          extra={
            <div className="flex gap-3 text-xs font-medium">
              <button className="text-emerald-700 hover:underline" onClick={() => marcarTodos(true)}>Marcar todos</button>
              <button className="text-slate-500 hover:underline" onClick={() => marcarTodos(false)}>Desmarcar</button>
            </div>
          }
        >
          <p className="text-sm text-slate-600">
            {leitura.formato}{leitura.banco ? ` · ${leitura.banco}` : ''} · {arquivo} · <strong>{itens.length} movimentações</strong>
            {repetidos > 0 && <> · {repetidos} parece(m) já lançada(s) e ficou(aram) desmarcada(s)</>}
          </p>

          <div className="rounded-xl bg-slate-50 px-3 py-1">
            <Interruptor ligado={invertido} onMudar={inverter}>
              <span className="font-medium">Inverter entradas e saídas</span>
              <span className="block text-xs text-slate-500">Use se as compras aparecerem como entrada (acontece em CSV de cartão).</span>
            </Interruptor>
          </div>

          <ul className="divide-y divide-slate-100">
            {itens.map((it, i) => {
              const l = it.lancamento;
              const receita = l.tipo === 'receita';
              const categorias = receita ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;
              return (
                <li key={i} className={`flex items-center gap-3 py-2.5 ${it.marcado ? '' : 'opacity-55'}`}>
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-emerald-600"
                    checked={it.marcado}
                    onChange={(e) => mudar(i, { marcado: e.target.checked })}
                    aria-label={`Importar ${l.descricao}`}
                  />
                  <IconeCategoria categoria={l.categoria} tamanho="p" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-800">{l.descricao}</div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span>{diaMes(l.data)}</span>
                      <select
                        className="max-w-[9.5rem] rounded-md border border-slate-200 bg-superficie px-1 py-0.5 text-xs text-slate-600"
                        value={l.categoria}
                        onChange={(e) => mudarCategoria(i, e.target.value)}
                        aria-label={`Categoria de ${l.descricao}`}
                      >
                        {categorias.map((c) => <option key={c} value={c}>{nomeCurto(c)}</option>)}
                      </select>
                      {it.repetido && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">já lançado?</span>}
                      {it.fatura && <span className="rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800">fatura do cartão</span>}
                    </div>
                  </div>
                  <div className={`shrink-0 text-sm font-semibold tabular-nums ${receita ? 'text-emerald-600' : 'text-slate-800'}`}>
                    {receita ? '+ ' : '− '}{brl(l.valor)}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-20 z-10 -mx-1 space-y-2 rounded-2xl border border-slate-200 bg-superficie p-3 shadow-lg md:bottom-4">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Entradas <strong className="text-emerald-600">{brl(entradas)}</strong></span>
              <span>Saídas <strong className="text-rose-600">{brl(saidas)}</strong></span>
            </div>
            <button className="btn w-full" disabled={escolhidos.length === 0} onClick={importar}>
              <ArrowLeftRight size={18} /> Importar {escolhidos.length} lançamento(s)
            </button>
          </div>
        </Secao>
      )}

      <Secao titulo="Como baixar o extrato" icone={Info}>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
          <li>Abra o app ou o site do seu banco e entre em <strong>Extrato</strong>.</li>
          <li>Procure <strong>Exportar</strong>, <strong>Baixar</strong> ou <strong>Compartilhar</strong> e escolha o período.</li>
          <li>Escolha o formato <strong>OFX</strong> (às vezes aparece como "Money" ou "Quicken"). Se não tiver, use <strong>CSV</strong> ou "Excel/planilha".</li>
          <li>Volte aqui e toque em <strong>Escolher arquivo</strong>.</li>
        </ol>
        <p className="text-xs leading-relaxed text-slate-500">
          Dica: se importar o extrato da conta <em>e</em> o do cartão, deixe o "pagamento da fatura" desmarcado para não contar o mesmo gasto duas vezes.
          Pode importar o mesmo arquivo de novo sem medo: o que já foi lançado vem desmarcado.
        </p>
      </Secao>
    </div>
  );
}
