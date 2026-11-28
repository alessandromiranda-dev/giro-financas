import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useInsights } from '../hooks';
import { brl, categoriasAcimaDaMedia, gastosPorCategoria, historico } from '../domain/fluxo';
import { analisarPendencia } from '../domain/pendencias';
import { ordenarDividas } from '../domain/dividas';
import { InsightCard, Secao, Stat } from '../components/ui';

const CORES = ['#059669', '#0284c7', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0d9488', '#65a30d', '#475569', '#ea580c', '#4f46e5'];

export default function Dashboard() {
  const { lancamentos, dividas, pendencias, mes, resumo, insights } = useInsights();
  const hist = historico(lancamentos, mes).map((r) => ({ ...r, nome: r.mes.slice(5) + '/' + r.mes.slice(2, 4) }));
  const categorias = gastosPorCategoria(lancamentos, mes);
  const acima = categoriasAcimaDaMedia(lancamentos, mes);
  const totalDividas = dividas.reduce((s, d) => s + d.saldo, 0);
  const reconsultar = pendencias.filter((p) => analisarPendencia(p).precisaReconsultar);
  const vencidas = pendencias.filter((p) => analisarPendencia(p).prazoVencido);
  const primeira = ordenarDividas(dividas, 'avalanche')[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat titulo="Receitas do mês" valor={brl(resumo.receitas)} cor="text-emerald-600" />
        <Stat titulo="Despesas do mês" valor={brl(resumo.despesas)} cor="text-red-600" />
        <Stat titulo="Sobra" valor={brl(resumo.sobra)} cor={resumo.sobra >= 0 ? 'text-emerald-700' : 'text-red-700'} />
        <Stat titulo="Total em dívidas" valor={brl(totalDividas)} />
      </div>

      <Secao titulo="O que fazer agora">
        {insights.map((i, k) => <InsightCard key={k} insight={i} />)}
        {primeira && (
          <InsightCard insight={{ nivel: 'info', titulo: `Próxima dívida a atacar: ${primeira.credor}`, texto: `Saldo de ${brl(primeira.saldo)} a ${primeira.jurosMensal}% a.m. Veja a ordem completa em Dívidas.` }} />
        )}
        {acima.map((a) => (
          <InsightCard key={a.categoria} insight={{ nivel: 'alerta', titulo: `Gasto alto em ${a.categoria}`, texto: `${brl(a.atual)} este mês contra uma média de ${brl(a.media)} nos meses anteriores.` }} />
        ))}
        {vencidas.length > 0 && (
          <InsightCard insight={{ nivel: 'acao', titulo: `${vencidas.length} pendência(s) passaram dos 5 anos`, texto: 'Você pode pedir a exclusão do registro. Veja em Pendências.' }} />
        )}
        {reconsultar.length > 0 && (
          <InsightCard insight={{ nivel: 'info', titulo: 'Hora de reconsultar seu CPF', texto: `${reconsultar.length} pendência(s) sem consulta há mais de 30 dias.` }} />
        )}
        {lancamentos.length === 0 && (
          <p className="text-sm text-slate-600">
            Comece cadastrando suas receitas e despesas em <Link className="text-emerald-700 underline" to="/lancamentos">Lançamentos</Link>.
          </p>
        )}
      </Secao>

      <div className="grid gap-4 md:grid-cols-2">
        <Secao titulo="Últimos 6 meses">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={hist}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="nome" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v) => brl(Number(v))} />
                <Legend />
                <Bar dataKey="receitas" name="Receitas" fill="#059669" />
                <Bar dataKey="despesas" name="Despesas" fill="#dc2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Secao>
        <Secao titulo="Despesas por categoria (mês)">
          {categorias.length === 0 ? (
            <p className="text-sm text-slate-500">Sem despesas neste mês.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={categorias} dataKey="valor" nameKey="categoria" outerRadius={90} label={(e) => String(e.name)}>
                    {categorias.map((_, i) => <Cell key={i} fill={CORES[i % CORES.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => brl(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Secao>
      </div>
    </div>
  );
}
