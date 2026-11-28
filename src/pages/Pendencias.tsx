import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, ExternalLink, Plus, Scale, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { db } from '../db/db';
import { useDados } from '../hooks';
import { brl, lerValor, valorParaTexto } from '../domain/fluxo';
import { analisarPendencia, formatarData, hojeISO } from '../domain/pendencias';
import type { Orgao, Pendencia } from '../domain/tipos';
import { LINKS_OFICIAIS } from '../content/juridico';
import { AvisoLegal, Campo, Interruptor, Painel, Secao, Vazio } from '../components/ui';

const ORGAOS: Orgao[] = ['Serasa', 'SPC', 'Boa Vista', 'Cartório (protesto)', 'Outro'];
const vazio = (): Pendencia => ({ orgao: 'Serasa', credor: '', valor: 0, vencimento: '', inclusao: '', ultimaConsulta: hojeISO(), reconhece: true, observacoes: '' });

export default function Pendencias() {
  const { pendencias, carregando } = useDados();
  const [editando, setEditando] = useState<Pendencia | null>(null);
  const botaoNova = <button className="btn" onClick={() => setEditando(vazio())}><Plus size={16} /> Registrar pendência</button>;

  return (
    <div className="space-y-4 md:space-y-6">
      <Secao titulo="Consulte seu CPF (grátis)" icone={Search}>
        <p className="text-sm text-slate-600">
          SPC e Serasa não oferecem API gratuita para pessoa física. Consulte nos sites abaixo e registre aqui o que encontrar: o Giro acompanha os prazos e lembra você de consultar de novo.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {LINKS_OFICIAIS.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="group flex items-start gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/40">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-800 group-hover:text-emerald-800">{l.nome}</div>
                <div className="text-xs text-slate-500">{l.desc}</div>
              </div>
              <ExternalLink size={16} className="mt-0.5 shrink-0 text-slate-400 group-hover:text-emerald-600" />
            </a>
          ))}
        </div>
      </Secao>

      <Secao titulo="Minhas pendências" icone={ShieldCheck} extra={pendencias.length > 0 ? <div className="hidden md:block">{botaoNova}</div> : undefined}>
        {!carregando && pendencias.length === 0 ? (
          <Vazio icone={ShieldCheck} titulo="Nenhuma pendência registrada" texto="Achou seu nome em algum cadastro? Registre aqui para acompanhar o prazo de 5 anos." acao={botaoNova} />
        ) : (
          <>
            <div className="space-y-3">
              {pendencias.map((p) => {
                const a = analisarPendencia(p);
                return (
                  <article key={p.id} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-800">{p.credor}</div>
                        <div className="text-xs text-slate-500">{p.orgao} · vencida em {formatarData(p.vencimento)}</div>
                      </div>
                      <div className="shrink-0 text-right font-semibold tabular-nums text-slate-900">{brl(p.valor)}</div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {a.prazoVencido
                        ? <span className="chip bg-emerald-100 text-emerald-800">Passou de 5 anos: pode pedir exclusão</span>
                        : <span className="chip bg-slate-100 text-slate-600">sai do cadastro até {formatarData(a.dataLimite)} ({a.diasRestantes} dias)</span>}
                      {!p.reconhece && <span className="chip bg-red-100 text-red-700">não reconhecida</span>}
                      {a.precisaReconsultar && <span className="chip bg-amber-100 text-amber-800">reconsultar</span>}
                    </div>
                    {p.observacoes && <p className="mt-2 text-xs text-slate-600">{p.observacoes}</p>}
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      <Link className="btn-sec h-9 px-3 text-emerald-700" to={`/juridico?p=${p.id}`}><Scale size={15} /> O que fazer?</Link>
                      <button className="btn-sec h-9 px-3" onClick={() => db.pendencias.update(p.id!, { ultimaConsulta: hojeISO() })}><CalendarCheck size={15} /> Consultei hoje</button>
                      <button className="btn-sec h-9 px-3" onClick={() => setEditando(p)}>Editar</button>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="md:hidden">{botaoNova}</div>
          </>
        )}
      </Secao>

      <AvisoLegal />

      <Painel aberto={editando !== null} onFechar={() => setEditando(null)} titulo={editando?.id ? 'Editar pendência' : 'Registrar pendência'}>
        {editando && <FormPendencia key={editando.id ?? 'nova'} inicial={editando} onPronto={() => setEditando(null)} />}
      </Painel>
    </div>
  );
}

function FormPendencia({ inicial, onPronto }: { inicial: Pendencia; onPronto: () => void }) {
  const [form, setForm] = useState(inicial);
  const [valor, setValor] = useState(valorParaTexto(inicial.valor));
  const [erro, setErro] = useState('');
  const set = <K extends keyof Pendencia>(k: K, v: Pendencia[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const final = { ...form, credor: form.credor.trim(), valor: lerValor(valor) };
    if (!final.credor) return setErro('Informe a empresa (credor).');
    if (!final.vencimento) return setErro('Informe a data de vencimento original.');
    if (final.id) await db.pendencias.put(final);
    else await db.pendencias.add(final);
    onPronto();
  }

  async function excluir() {
    if (!form.id || !confirm(`Excluir a pendência com ${form.credor}?`)) return;
    await db.pendencias.delete(form.id);
    onPronto();
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Órgão">
          <select className="input" value={form.orgao} onChange={(e) => set('orgao', e.target.value as Orgao)}>{ORGAOS.map((o) => <option key={o}>{o}</option>)}</select>
        </Campo>
        <Campo label="Valor (R$)"><input className="input tabular-nums" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" /></Campo>
      </div>
      <Campo label="Credor (empresa)"><input className="input" autoFocus value={form.credor} onChange={(e) => set('credor', e.target.value)} /></Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Vencimento original"><input className="input" type="date" value={form.vencimento} onChange={(e) => set('vencimento', e.target.value)} /></Campo>
        <Campo label="Inclusão (se souber)"><input className="input" type="date" value={form.inclusao ?? ''} onChange={(e) => set('inclusao', e.target.value)} /></Campo>
      </div>
      <Campo label="Última consulta"><input className="input" type="date" value={form.ultimaConsulta ?? ''} onChange={(e) => set('ultimaConsulta', e.target.value)} /></Campo>
      <Interruptor ligado={!form.reconhece} onMudar={(v) => set('reconhece', !v)}>
        <span className="font-medium">Não reconheço esta dívida</span>
      </Interruptor>
      <Campo label="Observações">
        <input className="input" value={form.observacoes ?? ''} onChange={(e) => set('observacoes', e.target.value)} placeholder="Protocolos, contatos, propostas de acordo…" />
      </Campo>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div className="flex gap-2 pt-1">
        {form.id && <button type="button" className="btn-perigo" onClick={excluir} aria-label="Excluir pendência"><Trash2 size={16} /></button>}
        <button className="btn flex-1">{form.id ? 'Salvar alterações' : 'Registrar'}</button>
      </div>
    </form>
  );
}
