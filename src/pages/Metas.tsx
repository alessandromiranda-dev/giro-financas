import { useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, CalendarClock, Pencil, Plus, Target, Trash2, Trophy } from 'lucide-react';
import { db } from '../db/db';
import { useInsights } from '../hooks';
import { brl, lerValor, valorParaTexto } from '../domain/fluxo';
import { analisarMeta, ordenarMetas, totalPorMes, type AnaliseMeta } from '../domain/metas';
import { formatarData } from '../domain/pendencias';
import type { Meta } from '../domain/tipos';
import { Campo, Painel, Secao, Segmentado, Vazio } from '../components/ui';

const ICONES = ['🎯', '✈️', '🏠', '🚗', '🎓', '💍', '📱', '🏖️', '🛡️', '🎁', '💻', '👶'];

/** "2027-10-15" → "out. de 2027" */
const mesAno = (iso: string) => {
  const [a, m] = iso.split('-').map(Number);
  return new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
};

function textoSituacao(m: Meta, a: AnaliseMeta) {
  switch (a.situacao) {
    case 'concluida': return 'Meta atingida! 🎉';
    case 'sem_prazo': return `Faltam ${brl(a.falta)} · sem prazo`;
    case 'atrasada': return `Prazo era ${mesAno(m.prazo!)} · faltam ${brl(a.falta)}`;
    default: return `Até ${mesAno(m.prazo!)} · ${brl(a.porMes!)}/mês`;
  }
}

export default function Metas() {
  const { metas, hoje, resumo, carregando } = useInsights();
  const [aberta, setAberta] = useState<number | null>(null);
  const [editando, setEditando] = useState<Meta | null>(null);

  const ordem = ordenarMetas(metas, hoje);
  const abertas = ordem.filter((m) => analisarMeta(m, hoje).situacao !== 'concluida');
  const concluidas = ordem.filter((m) => analisarMeta(m, hoje).situacao === 'concluida');
  const guardadoTotal = metas.reduce((s, m) => s + analisarMeta(m, hoje).guardado, 0);
  const alvoTotal = abertas.reduce((s, m) => s + m.valorAlvo, 0) + concluidas.reduce((s, m) => s + m.valorAlvo, 0);
  const porMes = totalPorMes(abertas, hoje);
  const atrasadas = abertas.filter((m) => analisarMeta(m, hoje).situacao === 'atrasada');
  const faltaAtrasadas = atrasadas.reduce((s, m) => s + analisarMeta(m, hoje).falta, 0);
  const metaAberta = metas.find((m) => m.id === aberta) ?? null;

  const novaMeta = () => setEditando({ nome: '', icone: '🎯', valorAlvo: 0, aportes: [], criadaEm: hoje });
  const botaoNova = <button className="btn" onClick={novaMeta}><Plus size={16} /> Nova meta</button>;

  if (!carregando && metas.length === 0) {
    return (
      <>
        <Vazio icone={Target} titulo="Nenhuma meta ainda" texto="Viagem, celular novo, entrada de um imóvel… Crie uma meta e o Giro mostra quanto guardar por mês para chegar lá." acao={botaoNova} />
        <PainelForm meta={editando} onFechar={() => setEditando(null)} onCriada={setAberta} />
      </>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <section className="grid grid-cols-2 gap-3 md:gap-4">
        <div className="card col-span-2 md:col-span-1">
          <div className="text-xs font-medium text-slate-500">Guardado nas metas</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{brl(guardadoTotal)}</div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${alvoTotal > 0 ? Math.min(guardadoTotal / alvoTotal, 1) * 100 : 0}%` }} />
          </div>
          <div className="mt-1 text-xs text-slate-500">de {brl(alvoTotal)} no total</div>
        </div>
        <div className="card col-span-2 md:col-span-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><CalendarClock size={14} /> Para chegar nos prazos</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{brl(porMes)}<span className="text-sm font-medium text-slate-500">/mês</span></div>
          <div className={`mt-2 text-xs ${porMes > 0 && resumo.sobra < porMes ? 'text-rose-600' : 'text-slate-500'}`}>
            {porMes === 0 ? 'Nenhuma meta dentro do prazo.' : `Sobra deste mês: ${brl(resumo.sobra)}${resumo.sobra < porMes ? ' (não cobre tudo)' : ''}`}
          </div>
          {atrasadas.length > 0 && (
            <div className="mt-1 text-xs text-rose-600">
              + {atrasadas.length} {atrasadas.length === 1 ? 'meta atrasada' : 'metas atrasadas'} (faltam {brl(faltaAtrasadas)})
            </div>
          )}
        </div>
      </section>

      <Secao titulo="Minhas metas" icone={Target} extra={<div className="hidden md:block">{botaoNova}</div>}>
        {abertas.length === 0 && <p className="text-sm text-slate-500">Todas as metas foram concluídas. Que tal criar a próxima?</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {abertas.map((m) => <CartaoMeta key={m.id} meta={m} hoje={hoje} onAbrir={() => setAberta(m.id!)} />)}
        </div>
        <div className="md:hidden">{botaoNova}</div>
      </Secao>

      {concluidas.length > 0 && (
        <Secao titulo="Concluídas" icone={Trophy}>
          <div className="grid gap-3 md:grid-cols-2">
            {concluidas.map((m) => <CartaoMeta key={m.id} meta={m} hoje={hoje} onAbrir={() => setAberta(m.id!)} />)}
          </div>
        </Secao>
      )}

      <Painel aberto={metaAberta !== null && editando === null} onFechar={() => setAberta(null)} titulo={metaAberta ? `${metaAberta.icone} ${metaAberta.nome}` : ''}>
        {metaAberta && (
          <DetalheMeta
            key={metaAberta.id}
            meta={metaAberta}
            hoje={hoje}
            onEditar={() => setEditando(metaAberta)}
            onExcluida={() => setAberta(null)}
          />
        )}
      </Painel>
      <PainelForm meta={editando} onFechar={() => setEditando(null)} onCriada={setAberta} />
    </div>
  );
}

function CartaoMeta({ meta: m, hoje, onAbrir }: { meta: Meta; hoje: string; onAbrir: () => void }) {
  const a = analisarMeta(m, hoje);
  const cor = a.situacao === 'concluida' ? 'bg-emerald-500' : a.situacao === 'atrasada' ? 'bg-rose-500' : 'bg-emerald-500';
  return (
    <button onClick={onAbrir} className="flex w-full flex-col gap-3 rounded-2xl border border-slate-200 p-4 text-left transition hover:border-emerald-300 hover:bg-emerald-50/30">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-2xl" aria-hidden="true">{m.icone}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-slate-800">{m.nome}</div>
          <div className={`text-xs ${a.situacao === 'atrasada' ? 'text-rose-600' : 'text-slate-500'}`}>{textoSituacao(m, a)}</div>
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-700">{Math.round(a.progresso * 100)}%</span>
      </div>
      <div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className={`h-full rounded-full ${cor} transition-all`} style={{ width: `${a.progresso * 100}%` }} />
        </div>
        <div className="mt-1.5 flex justify-between text-xs tabular-nums text-slate-500">
          <span>{brl(a.guardado)}</span>
          <span>{brl(m.valorAlvo)}</span>
        </div>
      </div>
    </button>
  );
}

function DetalheMeta({ meta: m, hoje, onEditar, onExcluida }: { meta: Meta; hoje: string; onEditar: () => void; onExcluida: () => void }) {
  const a = analisarMeta(m, hoje);
  const [tipo, setTipo] = useState<'guardar' | 'retirar'>('guardar');
  const [valor, setValor] = useState(a.porMes && a.porMes > a.guardadoEsteMes ? valorParaTexto(a.porMes - Math.max(a.guardadoEsteMes, 0)) : '');
  const [data, setData] = useState(hoje);
  const [erro, setErro] = useState('');

  async function registrar(e: FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (v <= 0) return setErro('Informe um valor maior que zero.');
    if (tipo === 'retirar' && v > a.guardado) return setErro(`Só há ${brl(a.guardado)} guardado nesta meta.`);
    await db.metas.update(m.id!, { aportes: [...m.aportes, { data, valor: tipo === 'guardar' ? v : -v }] });
    setValor('');
    setErro('');
  }

  async function apagarAporte(indice: number) {
    if (!confirm('Apagar este registro?')) return;
    await db.metas.update(m.id!, { aportes: m.aportes.filter((_, i) => i !== indice) });
  }

  async function excluir() {
    if (!confirm(`Excluir a meta "${m.nome}" e todo o histórico dela?`)) return;
    await db.metas.delete(m.id!);
    onExcluida();
  }

  const historico = m.aportes.map((ap, i) => ({ ...ap, i })).sort((x, y) => y.data.localeCompare(x.data) || y.i - x.i);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-slate-50 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-bold tabular-nums text-slate-900">{brl(a.guardado)}</span>
          <span className="text-sm text-slate-500">de {brl(m.valorAlvo)}</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${a.progresso * 100}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-600">
          {a.situacao === 'concluida' && 'Meta atingida! 🎉 Você pode continuar guardando ou criar a próxima.'}
          {a.situacao === 'sem_prazo' && `Faltam ${brl(a.falta)}. Defina um prazo para o Giro calcular quanto guardar por mês.`}
          {a.situacao === 'atrasada' && `O prazo (${formatarData(m.prazo!)}) já passou. Faltam ${brl(a.falta)}: guarde o que der ou escolha um prazo novo.`}
          {a.situacao === 'no_prazo' && (
            <>Para chegar até {formatarData(m.prazo!)}, guarde <strong className="text-slate-900">{brl(a.porMes!)}</strong> por mês ({a.mesesRestantes} {a.mesesRestantes === 1 ? 'mês' : 'meses'}). Este mês: {brl(a.guardadoEsteMes)}.</>
          )}
        </p>
      </div>

      <form onSubmit={registrar} className="space-y-3">
        <Segmentado
          cheio
          valor={tipo}
          onMudar={(t) => { setTipo(t); setErro(''); }}
          opcoes={[
            { valor: 'guardar', rotulo: 'Guardar', ativo: 'text-emerald-700' },
            { valor: 'retirar', rotulo: 'Retirar', ativo: 'text-rose-600' },
          ]}
        />
        <div className="grid grid-cols-5 gap-3">
          <div className="col-span-3">
            <Campo label="Valor (R$)">
              <input className="input tabular-nums" inputMode="decimal" value={valor} onChange={(e) => { setValor(e.target.value); setErro(''); }} placeholder="0,00" aria-label="Valor da movimentação" />
            </Campo>
          </div>
          <div className="col-span-2">
            <Campo label="Data"><input className="input px-2" type="date" value={data} onChange={(e) => setData(e.target.value)} required /></Campo>
          </div>
        </div>
        {erro && <p className="text-sm text-red-600">{erro}</p>}
        <button className="btn w-full">
          {tipo === 'guardar' ? <><ArrowDownLeft size={16} /> Guardar na meta</> : <><ArrowUpRight size={16} /> Retirar da meta</>}
        </button>
      </form>

      <div>
        <div className="label">Histórico</div>
        {historico.length === 0 ? (
          <p className="text-sm text-slate-500">Nada guardado ainda.</p>
        ) : (
          <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {historico.map((ap) => (
              <li key={ap.i} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="text-slate-500">{formatarData(ap.data)}{ap.inicial && <span className="ml-1.5 chip bg-slate-100 text-slate-500">valor inicial</span>}</span>
                <span className={`ml-auto font-semibold tabular-nums ${ap.valor >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {ap.valor >= 0 ? '+ ' : '− '}{brl(Math.abs(ap.valor))}
                </span>
                <button type="button" aria-label="Apagar registro" onClick={() => apagarAporte(ap.i)} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600">
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" className="btn-perigo" onClick={excluir} aria-label="Excluir meta"><Trash2 size={16} /></button>
        <button type="button" className="btn-sec flex-1" onClick={onEditar}><Pencil size={16} /> Editar meta</button>
      </div>
    </div>
  );
}

function PainelForm({ meta, onFechar, onCriada }: { meta: Meta | null; onFechar: () => void; onCriada: (id: number) => void }) {
  return (
    <Painel aberto={meta !== null} onFechar={onFechar} titulo={meta?.id ? 'Editar meta' : 'Nova meta'}>
      {meta && <FormMeta key={meta.id ?? 'nova'} inicial={meta} onPronto={onFechar} onCriada={onCriada} />}
    </Painel>
  );
}

function FormMeta({ inicial, onPronto, onCriada }: { inicial: Meta; onPronto: () => void; onCriada: (id: number) => void }) {
  const [form, setForm] = useState(inicial);
  const [alvo, setAlvo] = useState(valorParaTexto(inicial.valorAlvo));
  const [jaTenho, setJaTenho] = useState('');
  const [erro, setErro] = useState('');
  const set = <K extends keyof Meta>(k: K, v: Meta[K]) => setForm((f) => ({ ...f, [k]: v }));
  const nova = !inicial.id;

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const valorAlvo = lerValor(alvo);
    const nome = form.nome.trim();
    if (!nome) return setErro('Dê um nome para a meta.');
    if (valorAlvo <= 0) return setErro('Informe quanto você quer juntar.');
    const final: Meta = { ...form, nome, valorAlvo, prazo: form.prazo || undefined };
    if (nova) {
      const inicialGuardado = lerValor(jaTenho);
      if (inicialGuardado > 0) final.aportes = [{ data: form.criadaEm, valor: inicialGuardado, inicial: true }];
      const id = await db.metas.add(final);
      onPronto();
      onCriada(id);
    } else {
      await db.metas.put(final);
      onPronto();
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <div>
        <span className="label">Ícone</span>
        <div className="grid grid-cols-6 gap-1.5">
          {ICONES.map((ic) => (
            <button
              key={ic}
              type="button"
              aria-label={`Ícone ${ic}`}
              aria-pressed={form.icone === ic}
              onClick={() => set('icone', ic)}
              className={`flex h-11 items-center justify-center rounded-xl border text-xl ${form.icone === ic ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'}`}
            >
              {ic}
            </button>
          ))}
        </div>
      </div>
      <Campo label="Nome da meta">
        <input className="input" autoFocus={nova} value={form.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Viagem de férias" />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Quero juntar (R$)">
          <input className="input tabular-nums" inputMode="decimal" value={alvo} onChange={(e) => setAlvo(e.target.value)} placeholder="0,00" />
        </Campo>
        {nova && (
          <Campo label="Já tenho (R$)">
            <input className="input tabular-nums" inputMode="decimal" value={jaTenho} onChange={(e) => setJaTenho(e.target.value)} placeholder="0,00" />
          </Campo>
        )}
      </div>
      <div>
        <Campo label="Prazo (opcional)">
          <input className="input" type="date" min={form.criadaEm} value={form.prazo ?? ''} onChange={(e) => set('prazo', e.target.value || undefined)} />
        </Campo>
        {form.prazo && <button type="button" className="mt-1 text-xs font-medium text-slate-500 hover:underline" onClick={() => set('prazo', undefined)}>Tirar o prazo</button>}
      </div>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <button className="btn w-full"><Target size={16} /> {nova ? 'Criar meta' : 'Salvar alterações'}</button>
    </form>
  );
}
