import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowLeftRight, DatabaseBackup, Ellipsis, Eye, EyeOff, Lock, FileUp, House, Landmark, PiggyBank, Plus, Scale, Settings, ShieldAlert, Target, TrendingUp, Wallet, type LucideIcon,
} from 'lucide-react';
import { InstalarApp } from './Pwa';
import { Painel } from './ui';
import { useAbrirLancamento } from './NovoLancamento';
import { SeletorTema } from './Tema';
import { travarAgora, useDiscreto, useSeguranca } from '../seguranca';

interface Item { to: string; nome: string; descricao: string; icone: LucideIcon }

export const PAGINAS: Item[] = [
  { to: '/', nome: 'Início', descricao: 'Resumo do mês e o que fazer agora', icone: House },
  { to: '/lancamentos', nome: 'Lançamentos', descricao: 'Tudo o que entrou e saiu', icone: ArrowLeftRight },
  { to: '/dividas', nome: 'Dívidas', descricao: 'Ordem de pagamento e simulação', icone: Landmark },
  { to: '/contas', nome: 'Contas', descricao: 'Quanto você tem em cada banco e na carteira', icone: Wallet },
  { to: '/metas', nome: 'Metas', descricao: 'Objetivos para juntar dinheiro', icone: Target },
  { to: '/importar', nome: 'Importar extrato', descricao: 'Traga as movimentações do banco (OFX ou CSV)', icone: FileUp },
  { to: '/investir', nome: 'Investir', descricao: 'Trilha do básico ao avançado, com taxas do dia', icone: TrendingUp },
  { to: '/insights', nome: 'Sobras', descricao: 'Onde aplicar o que sobra e reserva de emergência', icone: PiggyBank },
  { to: '/pendencias', nome: 'SPC/Serasa', descricao: 'Pendências no seu CPF e prazos', icone: ShieldAlert },
  { to: '/juridico', nome: 'Guia jurídico', descricao: 'Seus direitos e modelos de reclamação', icone: Scale },
  { to: '/backup', nome: 'Backup', descricao: 'Salve e restaure seus dados', icone: DatabaseBackup },
  { to: '/ajustes', nome: 'Ajustes', descricao: 'Aparência, seus dados e sobre o app', icone: Settings },
];

/** As três primeiras aparecem na barra de baixo do celular; o resto fica em "Mais". */
const ABAS = PAGINAS.slice(0, 3);
const MAIS = PAGINAS.slice(3);

const logo = `${import.meta.env.BASE_URL}icon.svg`;

export function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const abrirLancamento = useAbrirLancamento();
  const [maisAberto, setMaisAberto] = useState(false);
  const atual = PAGINAS.find((p) => p.to === pathname) ?? PAGINAS[0];
  const emMais = MAIS.some((p) => p.to === pathname);
  // No celular, as telas das abas mostram o logo; as outras ganham a seta de voltar.
  const ehAba = ABAS.some((p) => p.to === pathname);
  // Volta para a tela anterior do app; se o app foi aberto direto nesta tela, vai para o Início.
  const voltar = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navegar(-1);
    else navegar('/', { replace: true });
  };

  return (
    <div className="min-h-dvh">
      {/* Menu lateral (computador) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/70 bg-superficie overflow-y-auto px-4 py-5 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <img src={logo} alt="" className="h-9 w-9 rounded-xl" />
          <div>
            <div className="text-lg font-bold leading-none text-slate-900">Giro</div>
            <div className="text-xs text-slate-500">Finanças pessoais</div>
          </div>
        </div>
        <button className="btn mb-5 w-full" onClick={() => abrirLancamento()}>
          <Plus size={18} /> Novo lançamento
        </button>
        <nav className="space-y-1">
          {PAGINAS.map(({ to, nome, icone: Icone }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Icone size={18} />
              {nome}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-4">
          <p className="px-2 text-xs leading-relaxed text-slate-400">
            Seus dados ficam só neste aparelho. Tema e backup ficam em Ajustes.
          </p>
        </div>
      </aside>

      <div className="md:pl-64">
        {/* Barra do topo */}
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-superficie/85 backdrop-blur" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 md:h-16 md:px-8">
            {ehAba ? (
              <img src={logo} alt="" className="h-8 w-8 rounded-lg md:hidden" />
            ) : (
              <button
                type="button"
                aria-label="Voltar"
                onClick={voltar}
                className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 active:scale-95 md:hidden"
              >
                <ArrowLeft size={22} />
              </button>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 md:text-xl">{atual.nome}</h1>
              <p className="hidden truncate text-xs text-slate-500 md:block">{atual.descricao}</p>
            </div>
            <div className="ml-auto flex items-center gap-1">
              <InstalarApp />
              <BotoesPrivacidade />
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 pb-28 pt-4 md:px-8 md:pb-12 md:pt-6">{children}</main>
      </div>

      {/* Barra de abas (celular) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-superficie/95 backdrop-blur md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid h-16 grid-cols-5">
          {ABAS.slice(0, 2).map((p) => <Aba key={p.to} item={p} />)}
          <div className="flex items-start justify-center">
            <button
              aria-label="Novo lançamento"
              onClick={() => abrirLancamento()}
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 ring-4 ring-slate-50 transition active:scale-95"
            >
              <Plus size={26} strokeWidth={2.5} />
            </button>
          </div>
          <Aba item={ABAS[2]} />
          <button
            onClick={() => setMaisAberto(true)}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${emMais ? 'text-emerald-700' : 'text-slate-500'}`}
          >
            <Ellipsis size={22} />
            Mais
          </button>
        </div>
      </nav>

      <Painel aberto={maisAberto} onFechar={() => setMaisAberto(false)} titulo="Mais opções">
        <div className="grid grid-cols-2 gap-3">
          {MAIS.map(({ to, nome, descricao, icone: Icone }) => (
            <button
              key={to}
              onClick={() => { setMaisAberto(false); navegar(to); }}
              className={`flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition ${
                pathname === to ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700"><Icone size={20} /></span>
              <span className="text-sm font-semibold text-slate-800">{nome}</span>
              <span className="text-xs leading-snug text-slate-500">{descricao}</span>
            </button>
          ))}
        </div>
        <div className="mt-5">
          <div className="label">Aparência</div>
          <SeletorTema />
        </div>
      </Painel>
    </div>
  );
}

function Aba({ item: { to, nome, icone: Icone } }: { item: Item }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) => `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-emerald-700' : 'text-slate-500'}`}
    >
      <Icone size={22} />
      {nome}
    </NavLink>
  );
}

/** Esconder valores (modo discreto) e, com PIN criado, travar o app na hora. */
function BotoesPrivacidade() {
  const [discreto, setDiscreto] = useDiscreto();
  const { pin } = useSeguranca();
  const estilo = 'flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 active:scale-95';
  return (
    <>
      <button type="button" className={estilo} aria-pressed={discreto} aria-label={discreto ? 'Mostrar valores' : 'Esconder valores'} title={discreto ? 'Mostrar valores' : 'Esconder valores'} onClick={() => setDiscreto(!discreto)}>
        {discreto ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
      {pin && (
        <button type="button" className={estilo} aria-label="Travar agora" title="Travar agora" onClick={travarAgora}>
          <Lock size={19} />
        </button>
      )}
    </>
  );
}
