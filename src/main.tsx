import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import './index.css';
import { AvisoPwa, InstalarApp, pedirArmazenamentoPersistente } from './components/Pwa';

// Cada página vira um arquivo separado, baixado só quando é aberta.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Lancamentos = lazy(() => import('./pages/Lancamentos'));
const Dividas = lazy(() => import('./pages/Dividas'));
const Insights = lazy(() => import('./pages/Insights'));
const Pendencias = lazy(() => import('./pages/Pendencias'));
const GuiaJuridico = lazy(() => import('./pages/GuiaJuridico'));
const Backup = lazy(() => import('./pages/Backup'));

const MENU = [
  { to: '/', nome: 'Início' },
  { to: '/lancamentos', nome: 'Lançamentos' },
  { to: '/dividas', nome: 'Dívidas' },
  { to: '/insights', nome: 'Sobras' },
  { to: '/pendencias', nome: 'SPC/Serasa' },
  { to: '/juridico', nome: 'Guia jurídico' },
  { to: '/backup', nome: 'Backup' },
];

function App() {
  return (
    <HashRouter>
      <header className="bg-emerald-700 text-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 md:py-3">
          <div className="text-lg font-bold">💸 Giro</div>
          <nav className="order-last -mx-1 flex w-full gap-1 overflow-x-auto whitespace-nowrap text-sm md:order-none md:mx-0 md:w-auto md:flex-wrap">
            {MENU.map((m) => (
              <NavLink key={m.to} to={m.to} end
                className={({ isActive }) => `rounded px-2 py-1 ${isActive ? 'bg-emerald-900' : 'hover:bg-emerald-600'}`}>
                {m.nome}
              </NavLink>
            ))}
          </nav>
          <InstalarApp />
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">
        <Suspense fallback={<p className="text-slate-500">Carregando…</p>}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/lancamentos" element={<Lancamentos />} />
            <Route path="/dividas" element={<Dividas />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/pendencias" element={<Pendencias />} />
            <Route path="/juridico" element={<GuiaJuridico />} />
            <Route path="/backup" element={<Backup />} />
          </Routes>
        </Suspense>
      </main>
      <AvisoPwa />
    </HashRouter>
  );
}

pedirArmazenamentoPersistente();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
