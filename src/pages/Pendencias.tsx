import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../db/db';
import { useDados } from '../hooks';
import { brl } from '../domain/fluxo';
import { analisarPendencia, formatarData, hojeISO } from '../domain/pendencias';
import type { Orgao, Pendencia } from '../domain/tipos';
import { LINKS_OFICIAIS } from '../content/juridico';
import { AvisoLegal, Campo, Secao } from '../components/ui';

const ORGAOS: Orgao[] = ['Serasa', 'SPC', 'Boa Vista', 'Cartório (protesto)', 'Outro'];
const vazio = (): Pendencia => ({ orgao: 'Serasa', credor: '', valor: 0, vencimento: '', inclusao: '', ultimaConsulta: hojeISO(), reconhece: true, observacoes: '' });

export default function Pendencias() {
  const { pendencias } = useDados();
  const [form, setForm] = useState<Pendencia>(vazio());
  const set = <K extends keyof Pendencia>(k: K, v: Pendencia[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!form.credor || !form.vencimento) return;
    if (form.id) await db.pendencias.put(form);
    else await db.pendencias.add(form);
    setForm(vazio());
  }

  return (
    <div className="space-y-4">
      <Secao titulo="1. Consulte seu CPF nos sites oficiais (grátis)">
        <p className="text-sm text-slate-600">
          SPC e Serasa não oferecem API gratuita para pessoa física. Consulte nos sites abaixo e registre aqui o que encontrar. O app acompanha os prazos e lembra você de consultar de novo.
        </p>
        <div className="grid gap-2 md:grid-cols-2">
          {LINKS_OFICIAIS.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 p-3 hover:border-emerald-400 hover:bg-emerald-50">
              <div className="text-sm font-medium text-emerald-700">{l.nome} ↗</div>
              <div className="text-xs text-slate-600">{l.desc}</div>
            </a>
          ))}
        </div>
      </Secao>

      <Secao titulo={form.id ? 'Editar pendência' : '2. Registrar pendência encontrada'}>
        <form onSubmit={salvar} className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Campo label="Órgão">
            <select className="input" value={form.orgao} onChange={(e) => set('orgao', e.target.value as Orgao)}>{ORGAOS.map((o) => <option key={o}>{o}</option>)}</select>
          </Campo>
          <Campo label="Credor (empresa)"><input className="input" value={form.credor} onChange={(e) => set('credor', e.target.value)} /></Campo>
          <Campo label="Valor (R$)"><input className="input" type="number" step="0.01" min="0" value={form.valor || ''} onChange={(e) => set('valor', Number(e.target.value))} /></Campo>
          <Campo label="Vencimento original"><input className="input" type="date" value={form.vencimento} onChange={(e) => set('vencimento', e.target.value)} /></Campo>
          <Campo label="Data de inclusão (se souber)"><input className="input" type="date" value={form.inclusao ?? ''} onChange={(e) => set('inclusao', e.target.value)} /></Campo>
          <Campo label="Última consulta"><input className="input" type="date" value={form.ultimaConsulta ?? ''} onChange={(e) => set('ultimaConsulta', e.target.value)} /></Campo>
          <label className="col-span-2 flex items-end gap-2 pb-2 text-sm">
            <input type="checkbox" checked={!form.reconhece} onChange={(e) => set('reconhece', !e.target.checked)} /> Não reconheço esta dívida
          </label>
          <div className="col-span-2 md:col-span-3">
            <Campo label="Observações"><input className="input" value={form.observacoes ?? ''} onChange={(e) => set('observacoes', e.target.value)} placeholder="Protocolos, contatos, propostas de acordo..." /></Campo>
          </div>
          <div className="col-span-2 flex items-end justify-end gap-2 md:col-span-1">
            {form.id && <button type="button" className="btn-sec" onClick={() => setForm(vazio())}>Cancelar</button>}
            <button className="btn">{form.id ? 'Salvar' : 'Adicionar'}</button>
          </div>
        </form>
      </Secao>

      <Secao titulo="Minhas pendências">
        {pendencias.length === 0 && <p className="text-sm text-slate-500">Nenhuma pendência registrada.</p>}
        <div className="space-y-2">
          {pendencias.map((p) => {
            const a = analisarPendencia(p);
            return (
              <div key={p.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">{p.credor} <span className="text-xs text-slate-500">· {p.orgao}</span></div>
                    <div className="text-xs text-slate-500">
                      {brl(p.valor)} · vencimento {formatarData(p.vencimento)} · sai do cadastro até {formatarData(a.dataLimite)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 text-xs">
                    {a.prazoVencido && <span className="rounded bg-emerald-100 px-2 py-0.5 text-emerald-800">Passou de 5 anos: pode pedir exclusão</span>}
                    {!a.prazoVencido && <span className="rounded bg-slate-100 px-2 py-0.5">faltam {a.diasRestantes} dias para o prazo de 5 anos</span>}
                    {!p.reconhece && <span className="rounded bg-red-100 px-2 py-0.5 text-red-800">não reconhecida</span>}
                    {a.precisaReconsultar && <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-800">reconsultar</span>}
                  </div>
                </div>
                {p.observacoes && <p className="mt-1 text-xs text-slate-600">{p.observacoes}</p>}
                <div className="mt-2 flex gap-3 text-xs">
                  <Link className="text-emerald-700 hover:underline" to={`/juridico?p=${p.id}`}>O que fazer? →</Link>
                  <button className="text-slate-600 hover:underline" onClick={() => db.pendencias.update(p.id!, { ultimaConsulta: hojeISO() })}>consultei hoje</button>
                  <button className="text-sky-700 hover:underline" onClick={() => setForm(p)}>editar</button>
                  <button className="text-red-600 hover:underline" onClick={() => db.pendencias.delete(p.id!)}>excluir</button>
                </div>
              </div>
            );
          })}
        </div>
      </Secao>
      <AvisoLegal />
    </div>
  );
}
