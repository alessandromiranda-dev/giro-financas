import { db } from '../db/db';
import { useInsights } from '../hooks';
import { brl } from '../domain/fluxo';
import { LIMITE_JUROS_CARO } from '../domain/sobras';
import { Campo, InsightCard, Secao } from '../components/ui';

export default function Insights() {
  const { config, resumo, despesaMedia, insights } = useInsights();
  const meta = despesaMedia * config.mesesReserva;
  const progresso = meta > 0 ? Math.min(config.reservaAtual / meta, 1) : 0;
  const salvar = (patch: Partial<typeof config>) => db.config.put({ ...config, id: 1, ...patch });

  return (
    <div className="space-y-4">
      <Secao titulo="Onde aplicar sua sobra">
        <p className="text-sm text-slate-600">Sobra deste mês: <strong>{brl(resumo.sobra)}</strong></p>
        {insights.map((i, k) => <InsightCard key={k} insight={i} />)}
      </Secao>

      <Secao titulo="Reserva de emergência">
        <div className="grid grid-cols-2 gap-3 md:w-1/2">
          <Campo label="Quanto já tenho guardado (R$)">
            <input className="input" type="number" min="0" value={config.reservaAtual || ''} onChange={(e) => salvar({ reservaAtual: Number(e.target.value) })} />
          </Campo>
          <Campo label="Meses de despesa a cobrir">
            <input className="input" type="number" min="1" max="24" value={config.mesesReserva} onChange={(e) => salvar({ mesesReserva: Number(e.target.value) || 6 })} />
          </Campo>
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-slate-600">
            <span>{brl(config.reservaAtual)}</span><span>Meta: {brl(meta)}</span>
          </div>
          <div className="h-3 rounded-full bg-slate-200">
            <div className="h-3 rounded-full bg-emerald-500" style={{ width: `${progresso * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-500">Despesa média mensal: {brl(despesaMedia)}. CLT costuma usar 6 meses; autônomo, de 9 a 12.</p>
        </div>
      </Secao>

      <Secao titulo="Como o app decide (a lógica por trás)">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Gastando mais do que ganha? Primeiro equilibre as contas.</li>
          <li>Tem dívida com juros acima de {LIMITE_JUROS_CARO}% ao mês? Quite. Nenhum investimento seguro rende mais que isso.</li>
          <li>Não tem reserva de emergência? Monte uma em aplicação com liquidez diária (Tesouro Selic, CDB 100% CDI).</li>
          <li>Reserva completa? Diversifique em objetivos de médio e longo prazo.</li>
        </ol>
        <p className="text-xs text-slate-500">Conteúdo educativo e não é recomendação de investimento.</p>
      </Secao>
    </div>
  );
}
