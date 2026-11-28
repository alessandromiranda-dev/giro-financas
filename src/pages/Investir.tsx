import { useState } from 'react';
import {
  BadgeCheck, Check, ChevronDown, CircleAlert, ExternalLink, GraduationCap, KeyRound, Lock, RefreshCw, TrendingUp, X,
} from 'lucide-react';
import { db } from '../db/db';
import { useInsights } from '../hooks';
import { brl, lerValor, receitaMediaMensal, valorParaTexto } from '../domain/fluxo';
import { emUmAno, juroReal, poupancaAnual, type ResultadoCotacao } from '../domain/mercado';
import { nivelAtual, quizAprovado, type EstadoNivel } from '../domain/trilha';
import { NIVEIS, PERFIS, TICKERS_SEM_CHAVE, type Ativo, type Nivel, type Perfil } from '../content/trilha';
import { useCotacoes, useTaxas, useTokenBrapi } from '../data/mercado';
import { Campo, Painel, Secao } from '../components/ui';

const pct = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
const COR_RISCO = { baixo: 'bg-emerald-100 text-emerald-800', médio: 'bg-amber-100 text-amber-800', alto: 'bg-red-100 text-red-700' };

export default function Investir() {
  const dados = useInsights();
  const { trilha, config } = dados;
  const atual = nivelAtual(trilha);
  const [abertos, setAbertos] = useState<number[]>([atual]);
  const [quiz, setQuiz] = useState<Nivel | null>(null);
  const [token, salvarToken] = useTokenBrapi();
  const alternar = (id: number) => setAbertos((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  const proximo = trilha.find((n) => !n.liberado);
  const falta = proximo?.requisitos.find((r) => !r.ok);

  async function aprovarQuiz(id: number) {
    const quizzes = [...new Set([...(config.quizzes ?? []), id])].sort();
    await db.config.put({ ...config, id: 1, quizzes });
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Progresso na trilha */}
      <section className="card space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">Sua trilha de investimentos</div>
            <div className="mt-0.5 text-lg font-bold text-slate-900">Nível {atual} de 4: {NIVEIS[atual - 1].titulo}</div>
          </div>
          <GraduationCap className="shrink-0 text-emerald-600" size={28} />
        </div>
        <ol className="grid grid-cols-4 gap-1.5">
          {trilha.map((n) => (
            <li key={n.id} className="space-y-1.5">
              <div className={`h-2 rounded-full ${n.liberado ? 'bg-emerald-500' : 'bg-slate-200'}`} />
              <div className={`flex items-center gap-1 text-[11px] font-medium ${n.liberado ? 'text-emerald-700' : 'text-slate-400'}`}>
                {n.liberado ? (n.quizAprovado ? <BadgeCheck size={13} /> : <Check size={13} />) : <Lock size={12} />}
                <span className="truncate">{['Reserva', 'Renda fixa', 'FIIs', 'Ações'][n.id - 1]}</span>
              </div>
            </li>
          ))}
        </ol>
        {proximo && falta && (
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
            <strong className="text-slate-800">Próximo passo para o nível {proximo.id}:</strong> {falta.texto.charAt(0).toLowerCase() + falta.texto.slice(1)}.
          </p>
        )}
        {!proximo && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Você liberou todos os níveis. Continue estudando antes de cada decisão. 🎓</p>}
      </section>

      <TaxasDoDia />

      {NIVEIS.map((nivel) => (
        <CartaoNivel
          key={nivel.id}
          nivel={nivel}
          estado={trilha[nivel.id - 1]}
          aberto={abertos.includes(nivel.id)}
          onAlternar={() => alternar(nivel.id)}
          onQuiz={() => setQuiz(nivel)}
          token={token}
          dados={dados}
        />
      ))}

      <ConfigCotacoes token={token} onSalvar={salvarToken} />

      <p className="flex gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
        <CircleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" />
        <span>
          <strong>Conteúdo educativo, não é recomendação de investimento.</strong> Os ativos são exemplos conhecidos para você estudar.
          Rentabilidade passada não garante rentabilidade futura. Antes de investir, leia os documentos do produto e, se precisar, procure um profissional certificado.
        </span>
      </p>

      <Painel aberto={quiz !== null} onFechar={() => setQuiz(null)} titulo={quiz ? `Quiz: ${quiz.titulo}` : ''}>
        {quiz && <Quiz key={quiz.id} nivel={quiz} onAprovado={() => aprovarQuiz(quiz.id)} onFechar={() => setQuiz(null)} />}
      </Painel>
    </div>
  );
}

function TaxasDoDia() {
  const { taxas, atualizadoEm, carregando, erro, atualizar } = useTaxas();
  return (
    <Secao
      titulo="Taxas de hoje"
      icone={TrendingUp}
      extra={
        <button className="btn-sec h-9 px-3" onClick={atualizar} disabled={carregando} aria-label="Atualizar taxas">
          <RefreshCw size={15} className={carregando ? 'animate-spin' : ''} />
        </button>
      }
    >
      {!taxas ? (
        <p className="text-sm text-slate-500">{carregando ? 'Buscando as taxas no Banco Central…' : erro || 'Sem dados ainda.'}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ['Selic', taxas.selic, 'juros básicos'],
              ['CDI', taxas.cdi, 'referência da renda fixa'],
              ['IPCA', taxas.ipca, 'inflação em 12 meses'],
              ['Poupança', poupancaAnual(taxas.selic), 'estimativa ao ano'],
            ].map(([nome, valor, desc]) => (
              <div key={nome as string} className="rounded-xl bg-slate-50 p-3">
                <div className="text-xs text-slate-500">{nome}</div>
                <div className="text-lg font-bold tabular-nums text-slate-900">{pct(valor as number)}</div>
                <div className="text-[11px] text-slate-400">{desc}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="label">R$ 1.000 guardados por 1 ano viram aproximadamente</div>
            <div className="grid gap-2 sm:grid-cols-3">
              <Comparacao nome="Poupança" valor={emUmAno(1000, poupancaAnual(taxas.selic), false)} />
              <Comparacao nome="Tesouro Selic ou CDB 100% do CDI" valor={emUmAno(1000, taxas.cdi, true)} destaque detalhe="já descontado o IR de 17,5%" />
              <Comparacao nome="Ganho acima da inflação" texto={`${pct(juroReal(taxas.cdi, taxas.ipca))} ao ano`} detalhe="CDI menos IPCA (juro real, antes do IR)" />
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Fonte: Banco Central (séries Selic, CDI e IPCA){atualizadoEm ? ` · atualizado em ${new Date(atualizadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : ''}
            {erro && <span className="block text-amber-600">{erro}</span>}
          </p>
        </>
      )}
    </Secao>
  );
}

function Comparacao({ nome, valor, texto, destaque, detalhe }: { nome: string; valor?: number; texto?: string; destaque?: boolean; detalhe?: string }) {
  return (
    <div className={`rounded-xl border p-3 ${destaque ? 'border-emerald-200 bg-emerald-50/60' : 'border-slate-200'}`}>
      <div className="text-xs text-slate-500">{nome}</div>
      <div className={`text-base font-semibold tabular-nums ${destaque ? 'text-emerald-700' : 'text-slate-800'}`}>{texto ?? brl(valor!)}</div>
      {detalhe && <div className="text-[11px] text-slate-400">{detalhe}</div>}
    </div>
  );
}

type Dados = ReturnType<typeof useInsights>;

function CartaoNivel({ nivel, estado, aberto, onAlternar, onQuiz, token, dados }: {
  nivel: Nivel; estado: EstadoNivel; aberto: boolean; onAlternar: () => void; onQuiz: () => void; token: string; dados: Dados;
}) {
  const travado = !estado.liberado;
  return (
    <section className={`card space-y-4 ${travado ? 'opacity-90' : ''}`}>
      <button onClick={onAlternar} className="flex w-full items-center gap-3 text-left" aria-expanded={aberto}>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          travado ? 'bg-slate-100 text-slate-400' : estado.quizAprovado ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-700'
        }`}>
          {travado ? <Lock size={16} /> : estado.quizAprovado ? <Check size={18} /> : nivel.id}
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-slate-800">Nível {nivel.id}: {nivel.titulo}</div>
          <div className="text-xs text-slate-500">{travado ? 'Travado' : estado.quizAprovado ? 'Quiz aprovado' : 'Liberado'} · {nivel.risco}</div>
        </div>
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition ${aberto ? 'rotate-180' : ''}`} />
      </button>

      {aberto && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">{nivel.resumo}</p>

          {travado ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-700"><Lock size={14} /> Para liberar este nível</div>
              <ul className="space-y-1.5">
                {estado.requisitos.map((r) => (
                  <li key={r.texto} className="flex items-start gap-2 text-sm">
                    {r.ok ? <Check size={16} className="mt-0.5 shrink-0 text-emerald-600" /> : <X size={16} className="mt-0.5 shrink-0 text-rose-500" />}
                    <span className={r.ok ? 'text-slate-500 line-through' : 'text-slate-700'}>{r.texto}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              {nivel.id === 1 && <ReservaEmergencia dados={dados} />}
              <ul className="space-y-2">
                {nivel.pontos.map((p) => (
                  <li key={p} className="flex gap-2 text-sm text-slate-700"><Check size={16} className="mt-0.5 shrink-0 text-emerald-600" /> {p}</li>
                ))}
              </ul>
              {nivel.produtos && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {nivel.produtos.map((p) => (
                    <div key={p.nome} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-800">{p.nome}</span>
                        <span className={`chip ${COR_RISCO[p.risco]}`}>risco {p.risco}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{p.texto}</p>
                    </div>
                  ))}
                </div>
              )}
              {nivel.ativos && <ListaAtivos ativos={nivel.ativos} token={token} />}
              <div className="flex flex-wrap items-center gap-3">
                <button className={estado.quizAprovado ? 'btn-sec' : 'btn'} onClick={onQuiz}>
                  <GraduationCap size={16} /> {estado.quizAprovado ? 'Refazer o quiz' : `Fazer o quiz do nível ${nivel.id}`}
                </button>
                {!estado.quizAprovado && nivel.id < 4 && <span className="text-xs text-slate-500">Acertar as 3 perguntas é uma das travas do nível {nivel.id + 1}.</span>}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function ReservaEmergencia({ dados }: { dados: Dados }) {
  const { config, despesaMedia, metaReserva, lancamentos, mes } = dados;
  const [texto, setTexto] = useState<string | null>(null);
  const perfil = config.perfil;
  const renda = receitaMediaMensal(lancamentos, mes);
  const salarios = renda > 0 ? metaReserva / renda : 0;
  const progresso = metaReserva > 0 ? Math.min(config.reservaAtual / metaReserva, 1) : 0;
  const salvar = (patch: Partial<typeof config>) => db.config.put({ ...config, id: 1, ...patch });

  return (
    <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
      <div>
        <div className="label">Como você ganha dinheiro?</div>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(PERFIS) as Perfil[]).map((p) => (
            <button
              key={p}
              onClick={() => salvar({ perfil: p, mesesReserva: PERFIS[p].meses })}
              aria-pressed={perfil === p}
              className={`rounded-xl border p-3 text-left text-sm transition ${perfil === p ? 'border-emerald-500 bg-superficie ring-2 ring-emerald-500/15' : 'border-slate-200 bg-superficie hover:border-slate-300'}`}
            >
              <div className="font-semibold text-slate-800">{PERFIS[p].nome}</div>
              <div className="text-xs text-slate-500">{PERFIS[p].meses} meses de custo de vida</div>
            </button>
          ))}
        </div>
        {perfil && <p className="mt-2 text-xs text-slate-500">{PERFIS[perfil].texto}</p>}
      </div>

      {despesaMedia > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm text-slate-600">Sua reserva ideal ({config.mesesReserva} meses × {brl(despesaMedia)})</span>
            <span className="text-xl font-bold tabular-nums text-slate-900">{brl(metaReserva)}</span>
          </div>
          {salarios > 0 && (
            <p className="text-sm text-slate-600">
              Isso equivale a <strong className="text-slate-900">{salarios.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} salários</strong> (renda média de {brl(renda)}).
            </p>
          )}
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${progresso * 100}%` }} />
          </div>
          <div className="grid grid-cols-2 items-end gap-3">
            <Campo label="Quanto já tenho guardado (R$)">
              <input
                className="input tabular-nums"
                inputMode="decimal"
                value={texto ?? valorParaTexto(config.reservaAtual)}
                onChange={(e) => setTexto(e.target.value)}
                onBlur={() => { if (texto !== null) { salvar({ reservaAtual: lerValor(texto) }); setTexto(null); } }}
                placeholder="0,00"
              />
            </Campo>
            <div className="pb-2 text-sm font-medium text-emerald-700">
              {progresso >= 1 ? 'Reserva completa! 🎉' : `Faltam ${brl(Math.max(metaReserva - config.reservaAtual, 0))}`}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-600">Registre suas despesas em Lançamentos para o Giro calcular o tamanho da sua reserva.</p>
      )}
    </div>
  );
}

function ListaAtivos({ ativos, token }: { ativos: Ativo[]; token: string }) {
  const { cotacoes, carregando } = useCotacoes(ativos.map((a) => a.ticker), token, true);
  const semChave = !token && ativos.some((a) => !TICKERS_SEM_CHAVE.includes(a.ticker));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="label mb-0">Exemplos para estudar</span>
        {carregando && <span className="text-xs text-slate-400">buscando cotações…</span>}
      </div>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {ativos.map((a) => <LinhaAtivo key={a.ticker} ativo={a} cotacao={cotacoes[a.ticker]} />)}
      </ul>
      {semChave && <p className="text-xs text-slate-500">Para ver o preço de todos, cadastre uma chave gratuita em "Cotações ao vivo", no fim da página.</p>}
    </div>
  );
}

function LinhaAtivo({ ativo: a, cotacao: c }: { ativo: Ativo; cotacao?: ResultadoCotacao }) {
  const ok = c && !('erro' in c) ? c : null;
  const aviso = c && 'erro' in c ? (c.erro === 'chave_invalida' ? 'chave inválida' : c.erro === 'falhou' ? 'sem conexão' : 'sem chave') : '…';
  return (
    <li className="p-3">
      <div className="flex items-center gap-3">
        <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-slate-700">{a.ticker}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-slate-800">{a.nome}</div>
          <div className="truncate text-xs text-slate-400">{a.segmento}</div>
        </div>
        <div className="shrink-0 text-right">
          {ok ? (
            <>
              <div className="text-sm font-semibold tabular-nums text-slate-800">{brl(ok.preco)}</div>
              <div className={`text-xs tabular-nums ${ok.variacaoDia >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{ok.variacaoDia >= 0 ? '+' : ''}{pct(ok.variacaoDia)} hoje</div>
            </>
          ) : (
            <div className="text-[11px] text-slate-400">{aviso}</div>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{a.texto}</p>
      {ok?.minimo52 !== undefined && ok.maximo52 !== undefined && (
        <p className="mt-0.5 text-[11px] tabular-nums text-slate-400">Últimos 12 meses: de {brl(ok.minimo52)} a {brl(ok.maximo52)}</p>
      )}
    </li>
  );
}

function ConfigCotacoes({ token, onSalvar }: { token: string; onSalvar: (t: string) => void }) {
  const [texto, setTexto] = useState(token);
  return (
    <Secao titulo="Cotações ao vivo (opcional)" icone={KeyRound}>
      <p className="text-sm text-slate-600">
        Sem chave, o Giro mostra o preço só de alguns papéis ({TICKERS_SEM_CHAVE.join(', ')}). Com uma chave gratuita da brapi.dev, mostra o de todos os exemplos.
        A chave fica salva <strong>só neste aparelho</strong> e não vai para o backup.
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
        <li>Crie uma conta grátis em <a className="link inline-flex items-center gap-0.5" href="https://brapi.dev/dashboard" target="_blank" rel="noreferrer">brapi.dev <ExternalLink size={12} /></a>.</li>
        <li>Copie o seu token no painel e cole abaixo.</li>
      </ol>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input className="input sm:max-w-sm" type="password" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cole aqui o token da brapi.dev" aria-label="Token da brapi.dev" />
        <div className="flex gap-2">
          <button className="btn" onClick={() => onSalvar(texto)} disabled={texto.trim() === token}>Salvar</button>
          {token && <button className="btn-sec" onClick={() => { setTexto(''); onSalvar(''); }}>Remover</button>}
        </div>
      </div>
      {token && <p className="text-xs text-emerald-700">Chave salva neste aparelho.</p>}
    </Secao>
  );
}

function Quiz({ nivel, onAprovado, onFechar }: { nivel: Nivel; onAprovado: () => void; onFechar: () => void }) {
  const [respostas, setRespostas] = useState<(number | null)[]>(nivel.quiz.map(() => null));
  const [corrigido, setCorrigido] = useState(false);
  const corretas = nivel.quiz.map((q) => q.correta);
  const passou = corrigido && quizAprovado(respostas, corretas);
  const acertos = respostas.filter((r, i) => r === corretas[i]).length;

  function corrigir() {
    setCorrigido(true);
    if (quizAprovado(respostas, corretas)) onAprovado();
  }

  return (
    <div className="space-y-5">
      {nivel.quiz.map((q, i) => (
        <fieldset key={q.pergunta} className="space-y-2">
          <legend className="mb-1 text-sm font-semibold text-slate-800">{i + 1}. {q.pergunta}</legend>
          {q.opcoes.map((op, j) => {
            const marcada = respostas[i] === j;
            const cor = !corrigido
              ? marcada ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:border-slate-300'
              : j === q.correta ? 'border-emerald-500 bg-emerald-50' : marcada ? 'border-rose-300 bg-rose-50' : 'border-slate-200 opacity-60';
            return (
              <label key={op} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm text-slate-700 ${cor}`}>
                <input
                  type="radio"
                  name={`p${i}`}
                  className="mt-0.5 accent-emerald-600"
                  checked={marcada}
                  disabled={corrigido}
                  onChange={() => setRespostas((r) => r.map((x, k) => (k === i ? j : x)))}
                />
                {op}
              </label>
            );
          })}
          {corrigido && respostas[i] !== q.correta && <p className="text-xs text-slate-600">💡 {q.explicacao}</p>}
        </fieldset>
      ))}

      {!corrigido ? (
        <button className="btn w-full" disabled={respostas.some((r) => r === null)} onClick={corrigir}>Ver resultado</button>
      ) : passou ? (
        <div className="space-y-3">
          <p className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
            Acertou tudo! 🎉 {nivel.id < 4 ? `Uma das travas do nível ${nivel.id + 1} foi liberada.` : 'Você completou a trilha.'}
          </p>
          <button className="btn w-full" onClick={onFechar}>Continuar</button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Você acertou {acertos} de {nivel.quiz.length}. Leia as dicas acima e tente de novo: é preciso acertar todas.</p>
          <button className="btn w-full" onClick={() => { setRespostas(nivel.quiz.map(() => null)); setCorrigido(false); }}>Tentar de novo</button>
        </div>
      )}
    </div>
  );
}
