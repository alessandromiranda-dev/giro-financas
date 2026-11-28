import type { ReactNode } from 'react';
import type { Insight } from '../domain/sobras';

export function AvisoLegal() {
  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
      <strong>Aviso:</strong> conteúdo informativo e educativo, baseado no Código de Defesa do Consumidor e em súmulas do STJ.
      <strong> Não substitui a orientação de um advogado ou da Defensoria Pública.</strong> Leis e entendimentos podem mudar.
    </div>
  );
}

export function Stat({ titulo, valor, cor }: { titulo: string; valor: string; cor?: string }) {
  return (
    <div className="card">
      <div className="text-xs text-slate-500">{titulo}</div>
      <div className={`text-2xl font-semibold ${cor ?? 'text-slate-800'}`}>{valor}</div>
    </div>
  );
}

const ESTILO: Record<Insight['nivel'], string> = {
  alerta: 'border-red-400 bg-red-50',
  acao: 'border-emerald-400 bg-emerald-50',
  info: 'border-sky-400 bg-sky-50',
};

export function InsightCard({ insight }: { insight: Insight }) {
  return (
    <div className={`rounded-lg border-l-4 p-3 ${ESTILO[insight.nivel]}`}>
      <div className="font-semibold text-slate-800">{insight.titulo}</div>
      <p className="mt-1 text-sm text-slate-700">{insight.texto}</p>
    </div>
  );
}

export function Secao({ titulo, children, extra }: { titulo: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-slate-800">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

export function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
