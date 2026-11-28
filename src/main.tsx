import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import './index.css';
import Dashboard from './pages/Dashboard';
import Lancamentos from './pages/Lancamentos';
import Dividas from './pages/Dividas';
import Insights from './pages/Insights';
import Pendencias from './pages/Pendencias';
import GuiaJuridico from './pages/GuiaJuridico';
import Backup from './pages/Backup';
import { AvisoPwa, InstalarApp, pedirArmazenamentoPersistente } from './components/Pwa';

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
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/lancamentos" element={<Lancamentos />} />
          <Route path="/dividas" element={<Dividas />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/pendencias" element={<Pendencias />} />
          <Route path="/juridico" element={<GuiaJuridico />} />
          <Route path="/backup" element={<Backup />} />
        </Routes>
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
