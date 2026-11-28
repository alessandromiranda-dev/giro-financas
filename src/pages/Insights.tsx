import { useState } from 'react';
import { BookOpen, PiggyBank, Sparkles } from 'lucide-react';
import { db } from '../db/db';
import { useInsights } from '../hooks';
import { brl, lerValor, rotuloMes, valorParaTexto } from '../domain/fluxo';
import { LIMITE_JUROS_CARO } from '../domain/sobras';
import { Campo, InsightCard, Secao } from '../components/ui';

export default function Insights() {
  const { config, mes, resumo, despesaMedia, insights } = useInsights();
  const meta = despesaMedia * config.mesesReserva;
  const progresso = meta > 0 ? Math.min(config.reservaAtual / meta, 1) : 0;
  const falta = Math.max(meta - config.reservaAtual, 0);
  const salvar = (patch: Partial<typeof config>) => db.config.put({ ...config, id: 1, ...patch });
  const [reservaTexto, setReservaTexto] = useState<string | null>(null);

  return (
    <div className="space-y-4 md:space-y-6">
      <Secao titulo="Onde aplicar sua sobra" icone={Sparkles}>
        <div className="flex items-baseline justify-between rounded-xl bg-slate-50 px-4 py-3">
          <span className="text-sm text-slate-600">Sobra de {rotuloMes(mes, false)}</span>
          <span className={`text-xl font-bold tabular-nums ${resumo.sobra >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{brl(resumo.sobra)}</span>
        </div>
        <div className="space-y-2">{insights.map((i, k) => <InsightCard key={k} insight={i} />)}</div>
      </Secao>

      <Secao titulo="Reserva de emergência" icone={PiggyBank}>
        <div className="flex items-center gap-5">
          <Anel progresso={progresso} />
          <div className="min-w-0 space-y-1">
            <div className="text-2xl font-bold tabular-nums text-slate-900">{brl(config.reservaAtual)}</div>
            <div className="text-sm text-slate-500">de {brl(meta)} ({config.mesesReserva} meses de despesa)</div>
            <div className="text-sm font-medium text-emerald-700">{falta > 0 ? `Faltam ${brl(falta)}` : 'Meta atingida! 🎉'}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 md:max-w-md">
          <Campo label="Quanto já tenho guardado (R$)">
            <input
              className="input tabular-nums"
              inputMode="decimal"
              value={reservaTexto ?? valorParaTexto(config.reservaAtual)}
              onChange={(e) => setReservaTexto(e.target.value)}
              onBlur={() => { if (reservaTexto !== null) { salvar({ reservaAtual: lerValor(reservaTexto) }); setReservaTexto(null); } }}
              placeholder="0,00"
            />
          </Campo>
          <Campo label="Meses de despesa a cobrir">
            <input className="input tabular-nums" type="number" min="1" max="24" value={config.mesesReserva} onChange={(e) => salvar({ mesesReserva: Number(e.target.value) || 6 })} />
          </Campo>
        </div>
        <p className="text-xs text-slate-500">Despesa média mensal: {brl(despesaMedia)}. Quem é CLT costuma usar 6 meses; autônomo, de 9 a 12.</p>
      </Secao>

      <Secao titulo="Como o Giro decide" icone={BookOpen}>
        <ol className="space-y-3">
          {[
            'Gastando mais do que ganha? Primeiro equilibre as contas.',
            `Tem dívida com juros acima de ${LIMITE_JUROS_CARO}% ao mês? Quite. Nenhum investimento seguro rende mais que isso.`,
            'Não tem reserva de emergência? Monte uma em aplicação com liquidez diária (Tesouro Selic, CDB 100% CDI).',
            'Reserva completa? Diversifique em objetivos de médio e longo prazo.',
          ].map((t, i) => (
            <li key={i} className="flex gap-3 text-sm text-slate-700">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">{i + 1}</span>
              <span className="pt-0.5">{t}</span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-slate-500">Conteúdo educativo, não é recomendação de investimento.</p>
      </Secao>
    </div>
  );
}

/** Anel de progresso em SVG. */
function Anel({ progresso }: { progresso: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-slate-200" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="#10b981" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progresso)} className="transition-all duration-500" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-lg font-bold text-slate-800">{Math.round(progresso * 100)}%</div>
    </div>
  );
}
