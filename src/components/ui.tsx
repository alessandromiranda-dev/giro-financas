import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Info, Lightbulb, Target, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import type { Insight } from '../domain/sobras';

export function AvisoLegal() {
  return (
    <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
      <Info size={18} className="mt-0.5 shrink-0 text-amber-600" />
      <p>
        <strong>Aviso:</strong> conteúdo informativo e educativo, baseado no Código de Defesa do Consumidor e em súmulas do STJ.
        <strong> Não substitui a orientação de um advogado ou da Defensoria Pública.</strong> Leis e entendimentos podem mudar.
      </p>
    </div>
  );
}

/** Número pequeno com rótulo, usado em resumos. */
export function Stat({ titulo, valor, cor, icone: Icone }: { titulo: string; valor: string; cor?: string; icone?: LucideIcon }) {
  return (
    <div className="card">
      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {Icone && <Icone size={14} />}
        {titulo}
      </div>
      <div className={`mt-1 text-lg font-semibold tabular-nums md:text-xl ${cor ?? 'text-slate-800'}`}>{valor}</div>
    </div>
  );
}

const ESTILO: Record<Insight['nivel'], { icone: LucideIcon; caixa: string; bolha: string }> = {
  alerta: { icone: TriangleAlert, caixa: 'border-red-100 bg-red-50/60', bolha: 'bg-red-100 text-red-600' },
  acao: { icone: Target, caixa: 'border-emerald-100 bg-emerald-50/60', bolha: 'bg-emerald-100 text-emerald-700' },
  info: { icone: Lightbulb, caixa: 'border-sky-100 bg-sky-50/60', bolha: 'bg-sky-100 text-sky-700' },
};

export function InsightCard({ insight }: { insight: Insight }) {
  const e = ESTILO[insight.nivel];
  return (
    <div className={`flex gap-3 rounded-xl border p-3 ${e.caixa}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${e.bolha}`}>
        <e.icone size={18} />
      </span>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-800">{insight.titulo}</div>
        <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{insight.texto}</p>
      </div>
    </div>
  );
}

export function Secao({ titulo, children, extra, icone: Icone }: { titulo: string; children: ReactNode; extra?: ReactNode; icone?: LucideIcon }) {
  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-800">
          {Icone && <Icone size={18} className="text-emerald-600" />}
          {titulo}
        </h2>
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

/** Mensagem para listas vazias, com uma ação opcional. */
export function Vazio({ icone: Icone, titulo, texto, acao }: { icone: LucideIcon; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Icone size={22} /></span>
      <div className="font-medium text-slate-700">{titulo}</div>
      {texto && <p className="max-w-sm text-sm text-slate-500">{texto}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}

/** Botões lado a lado em que só um fica selecionado. */
export function Segmentado<T extends string>({ opcoes, valor, onMudar, cheio = false }: {
  opcoes: { valor: T; rotulo: string; ativo?: string }[];
  valor: T;
  onMudar: (v: T) => void;
  cheio?: boolean;
}) {
  return (
    <div className={`${cheio ? 'flex w-full' : 'inline-flex'} rounded-xl bg-slate-100 p-1`}>
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          onClick={() => onMudar(o.valor)}
          className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            valor === o.valor ? `bg-superficie shadow-sm dark:bg-slate-200 ${o.ativo ?? 'text-slate-900'}` : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

/** Interruptor liga/desliga com texto ao lado. */
export function Interruptor({ ligado, onMudar, children }: { ligado: boolean; onMudar: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={() => onMudar(!ligado)} className="flex w-full items-center justify-between gap-3 py-1 text-left text-sm text-slate-700">
      <span>{children}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${ligado ? 'bg-emerald-600' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${ligado ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

/**
 * Painel que sobe de baixo no celular e aparece centralizado no computador.
 * Fecha com Esc ou tocando fora.
 */
export function Painel({ aberto, onFechar, titulo, children }: { aberto: boolean; onFechar: () => void; titulo: string; children: ReactNode }) {
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', tecla);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', tecla);
    };
  }, [aberto, onFechar]);

  if (!aberto) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="absolute inset-0 animate-surgir bg-black/40 backdrop-blur-[2px] dark:bg-black/60" onClick={onFechar} />
      <div className="relative max-h-[92dvh] w-full animate-subir overflow-y-auto rounded-t-3xl bg-superficie px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl md:max-w-lg md:rounded-3xl md:pb-6 md:pt-5">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 md:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
          <button type="button" aria-label="Fechar" data-fechar-painel onClick={onFechar} className="rounded-full p-2 text-slate-500 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
