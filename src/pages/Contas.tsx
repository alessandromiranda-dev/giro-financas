import { useState, type FormEvent } from 'react';
import { Banknote, Landmark, PiggyBank, Plus, Trash2, Wallet, type LucideIcon } from 'lucide-react';
import { db } from '../db/db';
import { useDados } from '../hooks';
import { NOMES_TIPO_CONTA, resumirContas } from '../domain/contas';
import { brl, lerValor, valorParaTexto } from '../domain/fluxo';
import { hojeISO } from '../domain/pendencias';
import type { Conta, TipoConta } from '../domain/tipos';
import { Campo, Interruptor, Painel, Secao, Vazio } from '../components/ui';

const ICONES: Record<TipoConta, LucideIcon> = { conta: Landmark, dinheiro: Banknote, guardado: PiggyBank };
const vazia = (): Conta => ({ uid: '', nome: '', tipo: 'conta', saldo: 0, em: 0 });

export default function Contas() {
  const { config, lancamentos, carregando } = useDados();
  const [editando, setEditando] = useState<Conta | null>(null);
  const r = resumirContas(config.contas ?? [], lancamentos, hojeISO());
  const salvarContas = (contas: Conta[]) => db.config.put({ ...config, id: 1, contas });
  const botaoNova = <button className="btn" onClick={() => setEditando(vazia())}><Plus size={16} /> Adicionar conta</button>;

  if (carregando) return null;
  return (
    <div className="space-y-4 md:space-y-6">
      {r.contas.length === 0 ? (
        <Vazio icone={Wallet} titulo="Nenhuma conta cadastrada" texto="Informe quanto você tem em cada banco e na carteira. Depois, cada lançamento atualiza o saldo sozinho." acao={botaoNova} />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 md:gap-4">
            <div className="card">
              <div className="text-xs font-medium text-slate-500">Disponível agora</div>
              <div className={`mt-1 text-xl font-bold tabular-nums md:text-2xl ${r.disponivel < 0 ? 'text-red-600' : 'text-slate-900'}`}>{brl(r.disponivel)}</div>
            </div>
            <div className="card">
              <div className="text-xs font-medium text-slate-500">Guardado</div>
              <div className="mt-1 text-xl font-bold tabular-nums text-emerald-700 md:text-2xl">{brl(r.guardado)}</div>
            </div>
          </section>

          <Secao titulo="Suas contas" icone={Wallet} extra={botaoNova}>
            <ul className="space-y-2">
              {r.contas.map((c) => {
                const Icone = ICONES[c.tipo];
                return (
                  <li key={c.uid}>
                    <button onClick={() => setEditando({ ...c, saldo: c.atual })} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50/30">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><Icone size={18} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-slate-800">{c.nome}</div>
                        <div className="text-xs text-slate-500">Conferido em {new Date(c.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</div>
                      </div>
                      <div className={`shrink-0 font-semibold tabular-nums ${c.atual < 0 ? 'text-red-600' : 'text-slate-900'}`}>{brl(c.atual)}</div>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="text-sm text-slate-500">O saldo muda com os lançamentos que você faz em cada conta. Se ficar diferente do banco, toque na conta e corrija.</p>
          </Secao>
        </>
      )}

      <Painel aberto={editando !== null} onFechar={() => setEditando(null)} titulo={editando?.uid ? 'Editar conta' : 'Nova conta'}>
        {editando && (
          <FormConta
            key={editando.uid || 'nova'}
            inicial={editando}
            onSalvar={async (c, novoSaldo) => {
              const contas = config.contas ?? [];
              // só renomear não mexe no saldo informado: os lançamentos continuam contando a partir dele
              const saldo = novoSaldo === undefined ? {} : { saldo: novoSaldo, em: Date.now() };
              await salvarContas(c.uid
                ? contas.map((o) => (o.uid === c.uid ? { ...o, ...c, ...saldo } : o))
                : [...contas, { ...c, uid: crypto.randomUUID(), saldo: novoSaldo ?? 0, em: Date.now() }]);
              setEditando(null);
            }}
            onExcluir={async () => {
              await salvarContas((config.contas ?? []).filter((o) => o.uid !== editando.uid));
              setEditando(null);
            }}
          />
        )}
      </Painel>
    </div>
  );
}

function FormConta({ inicial, onSalvar, onExcluir }: { inicial: Conta; onSalvar: (c: Pick<Conta, 'uid' | 'nome' | 'tipo'>, novoSaldo?: number) => void; onExcluir: () => void }) {
  const [nome, setNome] = useState(inicial.nome);
  const [tipo, setTipo] = useState<TipoConta>(inicial.tipo);
  const [saldo, setSaldo] = useState(valorParaTexto(Math.abs(inicial.saldo)));
  // o teclado numérico do celular não tem sinal de menos
  const [negativo, setNegativo] = useState(inicial.saldo < 0);
  const [erro, setErro] = useState('');

  function salvar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return setErro('Informe o nome da conta.');
    const digitado = lerValor(saldo);
    const valor = tipo === 'conta' && negativo ? -Math.abs(digitado) : digitado;
    onSalvar({ uid: inicial.uid, nome: nome.trim(), tipo }, !inicial.uid || valor !== inicial.saldo ? valor : undefined);
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <Campo label="Nome">
        <input className="input" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Banco X, carteira" />
      </Campo>
      <Campo label="Tipo">
        <select className="input" value={tipo} onChange={(e) => setTipo(e.target.value as TipoConta)}>
          {Object.entries(NOMES_TIPO_CONTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </Campo>
      <Campo label="Saldo agora (R$)">
        <input className="input tabular-nums" inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} placeholder="0,00" />
      </Campo>
      {tipo === 'conta' && (
        <Interruptor ligado={negativo} onMudar={setNegativo}>
          <span className="font-medium">Está negativo</span>
          <span className="block text-xs text-slate-500">Usando o cheque especial</span>
        </Interruptor>
      )}
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div className="flex gap-2 pt-1">
        {inicial.uid && (
          <button type="button" className="btn-perigo" onClick={() => confirm(`Excluir a conta "${inicial.nome}"? Os lançamentos continuam.`) && onExcluir()} aria-label="Excluir conta"><Trash2 size={16} /></button>
        )}
        <button className="btn flex-1">{inicial.uid ? 'Salvar alterações' : 'Adicionar conta'}</button>
      </div>
    </form>
  );
}
