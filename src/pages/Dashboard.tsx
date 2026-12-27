import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { ArrowDownRight, ArrowRight, ArrowUpRight, GraduationCap, Landmark, Lock, PiggyBank, Plus, Sparkles, Target, Wallet } from 'lucide-react';
import { useInsights } from '../hooks';
import { brl, categoriasAcimaDaMedia, gastosPorCategoria, historico, rotuloMes } from '../domain/fluxo';
import { analisarPendencia } from '../domain/pendencias';
import { resumirContas } from '../domain/contas';
import { ordenarDividas } from '../domain/dividas';
import { analisarMeta, ordenarMetas } from '../domain/metas';
import { nivelAtual } from '../domain/trilha';
import { NIVEIS } from '../content/trilha';
import type { Insight } from '../domain/sobras';
import { InsightCard, Secao } from '../components/ui';
import { IconeCategoria, nomeCurto, visualCategoria } from '../components/categorias';
import { useAbrirLancamento } from '../components/NovoLancamento';
import { LinhaLancamento } from '../components/LinhaLancamento';

const MAX_DICAS = 3;

export default function Dashboard() {
  const { lancamentos, dividas, pendencias, config, metas, hoje, mes, resumo, despesaMedia, insights, carregando, trilha } = useInsights();
  const abrir = useAbrirLancamento();
  const [todasDicas, setTodasDicas] = useState(false);

  const hist = historico(lancamentos, mes).map((r) => ({ ...r, nome: rotuloMes(r.mes, false).slice(0, 3) }));
  const saldos = resumirContas(config.contas ?? [], lancamentos, hoje);
  const categorias = gastosPorCategoria(lancamentos, mes);
  const totalDividas = dividas.reduce((s, d) => s + d.saldo, 0);
  const primeira = ordenarDividas(dividas, 'avalanche')[0];
  const metaReserva = despesaMedia * config.mesesReserva;
  const progressoReserva = metaReserva > 0 ? Math.min(config.reservaAtual / metaReserva, 1) : 0;
  const usoDaReceita = resumo.receitas > 0 ? Math.min(resumo.despesas / resumo.receitas, 1) : 0;

  const dicas: Insight[] = [
    ...insights,
    ...(primeira ? [{ nivel: 'info' as const, titulo: `Próxima dívida a atacar: ${primeira.credor}`, texto: `Saldo de ${brl(primeira.saldo)} a ${primeira.jurosMensal.toLocaleString('pt-BR')}% ao mês. Veja a ordem completa em Dívidas.` }] : []),
    ...categoriasAcimaDaMedia(lancamentos, mes).map((a) => ({ nivel: 'alerta' as const, titulo: `Gasto alto em ${nomeCurto(a.categoria)}`, texto: `${brl(a.atual)} este mês, contra uma média de ${brl(a.media)} nos meses anteriores.` })),
    ...(() => {
      const vencidas = pendencias.filter((p) => analisarPendencia(p).prazoVencido).length;
      const reconsultar = pendencias.filter((p) => analisarPendencia(p).precisaReconsultar).length;
      return [
        ...(vencidas ? [{ nivel: 'acao' as const, titulo: `${vencidas} pendência(s) passaram dos 5 anos`, texto: 'Você pode pedir a exclusão do registro. Veja em SPC/Serasa.' }] : []),
        ...(reconsultar ? [{ nivel: 'info' as const, titulo: 'Hora de reconsultar seu CPF', texto: `${reconsultar} pendência(s) sem consulta há mais de 30 dias.` }] : []),
      ];
    })(),
  ];

  if (carregando) return null;
  if (lancamentos.length === 0) return <BoasVindas onComecar={() => abrir()} />;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Destaque do mês */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#059669] to-[#065f46] p-5 text-white shadow-lg shadow-black/10 md:p-7">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 right-16 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative">
          <div className="text-sm font-medium text-white/80">Sobra de {rotuloMes(mes, false)}</div>
          <div className="mt-1 text-4xl font-bold tabular-nums tracking-tight md:text-5xl">{brl(resumo.sobra)}</div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="flex items-center gap-1.5 text-xs text-white/80"><ArrowUpRight size={14} /> Entrou</div>
              <div className="mt-0.5 font-semibold tabular-nums md:text-lg">{brl(resumo.receitas)}</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="flex items-center gap-1.5 text-xs text-white/80"><ArrowDownRight size={14} /> Saiu</div>
              <div className="mt-0.5 font-semibold tabular-nums md:text-lg">{brl(resumo.despesas)}</div>
            </div>
          </div>
          {resumo.receitas > 0 && (
            <div className="mt-4">
              <div className="h-2 overflow-hidden rounded-full bg-white/20">
                <div className={`h-full rounded-full ${usoDaReceita >= 1 ? 'bg-[#fca5a5]' : 'bg-white'}`} style={{ width: `${usoDaReceita * 100}%` }} />
              </div>
              <div className="mt-1.5 text-xs text-white/80">Você gastou {Math.round((resumo.despesas / resumo.receitas) * 100)}% do que entrou</div>
            </div>
          )}
        </div>
      </section>

      {/* Saldo de verdade: a sobra acima é só entradas menos saídas do mês */}
      <Link to="/contas" className="card group flex items-center gap-4 transition hover:border-emerald-200">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Wallet size={22} /></span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-slate-500">Saldo nas contas</div>
          {saldos.contas.length > 0 ? (
            <>
              <div className={`text-lg font-semibold tabular-nums md:text-xl ${saldos.disponivel < 0 ? 'text-red-600' : 'text-slate-800'}`}>{brl(saldos.disponivel)}</div>
              {saldos.guardado > 0 && <div className="text-xs text-slate-500">mais {brl(saldos.guardado)} guardados</div>}
            </>
          ) : (
            <div className="text-sm text-slate-700">Informe quanto você tem em cada banco</div>
          )}
        </div>
        <ArrowRight size={16} className="shrink-0 text-slate-300 transition group-hover:text-emerald-600" />
      </Link>

      {/* Atalhos: dívidas e reserva */}
      <div className="grid grid-cols-2 gap-3 md:gap-4">
        <Link to="/dividas" className="card group transition hover:border-emerald-200">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="flex items-center gap-1.5"><Landmark size={14} /> Dívidas</span>
            <ArrowRight size={14} className="text-slate-300 transition group-hover:text-emerald-600" />
          </div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-slate-800 md:text-xl">{brl(totalDividas)}</div>
          <div className="mt-0.5 text-xs text-slate-500">{dividas.length ? `${dividas.length} em aberto` : 'Nenhuma dívida 🎉'}</div>
        </Link>
        <Link to="/insights" className="card group transition hover:border-emerald-200">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span className="flex items-center gap-1.5"><PiggyBank size={14} /> Reserva</span>
            <ArrowRight size={14} className="text-slate-300 transition group-hover:text-emerald-600" />
          </div>
          <div className="mt-1 text-lg font-semibold tabular-nums text-slate-800 md:text-xl">{brl(config.reservaAtual)}</div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${progressoReserva * 100}%` }} />
          </div>
          <div className="mt-1 text-xs text-slate-500">{Math.round(progressoReserva * 100)}% da meta</div>
        </Link>
      </div>

      <TrilhaResumo trilha={trilha} />

      {dicas.length > 0 && (
        <Secao titulo="O que fazer agora" icone={Sparkles}>
          <div className="space-y-2">
            {(todasDicas ? dicas : dicas.slice(0, MAX_DICAS)).map((i, k) => <InsightCard key={k} insight={i} />)}
          </div>
          {dicas.length > MAX_DICAS && (
            <button className="link text-sm" onClick={() => setTodasDicas((v) => !v)}>
              {todasDicas ? 'Mostrar menos' : `Ver mais ${dicas.length - MAX_DICAS} dica(s)`}
            </button>
          )}
        </Secao>
      )}

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <Secao titulo="Para onde foi o dinheiro">
          {categorias.length === 0 ? (
            <p className="text-sm text-slate-500">Nenhuma despesa em {rotuloMes(mes, false)}.</p>
          ) : (
            <ul className="space-y-3">
              {categorias.slice(0, 6).map(({ categoria, valor }) => {
                const pct = resumo.despesas > 0 ? valor / resumo.despesas : 0;
                return (
                  <li key={categoria} className="flex items-center gap-3">
                    <IconeCategoria categoria={categoria} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-slate-700">{nomeCurto(categoria)}</span>
                        <span className="shrink-0 tabular-nums text-slate-800">{brl(valor)}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, backgroundColor: visualCategoria(categoria).cor }} />
                        </div>
                        <span className="w-9 text-right text-xs tabular-nums text-slate-400">{Math.round(pct * 100)}%</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>

        <Secao titulo="Últimos 6 meses" extra={
          <div className="flex gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Entrou</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-400" />Saiu</span>
          </div>
        }>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={hist} barGap={4} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <XAxis dataKey="nome" fontSize={12} tickLine={false} axisLine={false} stroke="#94a3b8" />
                <Tooltip
                  cursor={{ fill: 'rgb(var(--c-slate-100))' }}
                  formatter={(v) => brl(Number(v))}
                  contentStyle={{ borderRadius: 12, border: '1px solid rgb(var(--c-slate-200))', background: 'rgb(var(--superficie))', color: 'rgb(var(--c-slate-800))', fontSize: 12 }}
                  labelStyle={{ color: 'rgb(var(--c-slate-500))' }}
                />
                <Bar dataKey="receitas" name="Entrou" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={18} />
                <Bar dataKey="despesas" name="Saiu" fill="#fb7185" radius={[6, 6, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Secao>
      </div>

      {metas.length > 0 && (
        <Secao titulo="Metas" icone={Target} extra={<Link to="/metas" className="link text-sm">Ver todas</Link>}>
          <ul className="grid gap-3 md:grid-cols-3">
            {ordenarMetas(metas, hoje).filter((m) => analisarMeta(m, hoje).situacao !== 'concluida').slice(0, 3).map((m) => {
              const a = analisarMeta(m, hoje);
              return (
                <li key={m.id}>
                  <Link to="/metas" className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-slate-50">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl" aria-hidden="true">{m.icone}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-slate-700">{m.nome}</span>
                        <span className="shrink-0 text-xs tabular-nums text-slate-500">{Math.round(a.progresso * 100)}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className={`h-full rounded-full ${a.situacao === 'atrasada' ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${a.progresso * 100}%` }} />
                      </div>
                      <div className="mt-1 text-xs tabular-nums text-slate-500">{brl(a.guardado)} de {brl(m.valorAlvo)}</div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Secao>
      )}

      <Secao titulo="Últimos lançamentos" extra={<Link to="/lancamentos" className="link text-sm">Ver todos</Link>}>
        <ul className="-mx-2 divide-y divide-slate-100">
          {lancamentos.slice(0, 5).map((l) => <LinhaLancamento key={l.id} lancamento={l} mostrarData />)}
        </ul>
      </Secao>
    </div>
  );
}

function TrilhaResumo({ trilha }: { trilha: ReturnType<typeof useInsights>['trilha'] }) {
  const atual = nivelAtual(trilha);
  const proximo = trilha.find((n) => !n.liberado);
  const falta = proximo?.requisitos.find((r) => !r.ok);
  return (
    <Link to="/investir" className="card group flex items-center gap-4 transition hover:border-emerald-200">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><GraduationCap size={22} /></span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-slate-500">Trilha de investimentos · nível {atual} de 4</div>
        <div className="truncate font-semibold text-slate-800">{NIVEIS[atual - 1].titulo}</div>
        {proximo && falta && (
          <div className="flex items-center gap-1 truncate text-xs text-slate-500"><Lock size={11} className="shrink-0" /> Próximo: {falta.texto.charAt(0).toLowerCase() + falta.texto.slice(1)}</div>
        )}
      </div>
      <div className="hidden shrink-0 gap-1 sm:flex">
        {trilha.map((n) => <span key={n.id} className={`h-2 w-6 rounded-full ${n.liberado ? 'bg-emerald-500' : 'bg-slate-200'}`} />)}
      </div>
      <ArrowRight size={16} className="shrink-0 text-slate-300 transition group-hover:text-emerald-600" />
    </Link>
  );
}

function BoasVindas({ onComecar }: { onComecar: () => void }) {
  const passos = [
    { icone: Wallet, titulo: 'Registre o que entra e sai', texto: 'Salário, aluguel, mercado… Marque o que repete todo mês.' },
    { icone: Landmark, titulo: 'Cadastre suas dívidas', texto: 'O Giro mostra qual pagar primeiro e quando você fica livre.' },
    { icone: PiggyBank, titulo: 'Veja onde pôr a sobra', texto: 'Quitar dívida cara, montar reserva ou investir.' },
  ];
  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-gradient-to-br from-[#059669] to-[#065f46] p-6 text-white md:p-8">
        <h2 className="text-2xl font-bold md:text-3xl">Bem-vindo ao Giro 👋</h2>
        <p className="mt-2 max-w-md text-white/80">Organize seu dinheiro em poucos minutos. Tudo fica salvo só neste aparelho.</p>
        <button onClick={onComecar} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#065f46] shadow-sm transition active:scale-[.98]">
          <Plus size={18} /> Adicionar primeiro lançamento
        </button>
      </section>
      <div className="grid gap-3 md:grid-cols-3">
        {passos.map(({ icone: Icone, titulo, texto }, i) => (
          <div key={titulo} className="card flex gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icone size={20} /></span>
            <div>
              <div className="text-sm font-semibold text-slate-800">{i + 1}. {titulo}</div>
              <p className="mt-0.5 text-sm text-slate-500">{texto}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
