import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { AvisoPwa, pedirArmazenamentoPersistente } from './components/Pwa';
import { Layout } from './components/Layout';
import { ProvedorLancamento } from './components/NovoLancamento';
import { prepararPlataforma } from './plataforma';
import { Trava } from './components/Trava';
import { useDiscreto } from './seguranca';
import { iniciarSincronizacaoAutomatica } from './nuvem/motor';
import { iniciarEntradaAutomatica } from './entrada';

// Cada página vira um arquivo separado, baixado só quando é aberta.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Lancamentos = lazy(() => import('./pages/Lancamentos'));
const Dividas = lazy(() => import('./pages/Dividas'));
const Insights = lazy(() => import('./pages/Insights'));
const Pendencias = lazy(() => import('./pages/Pendencias'));
const GuiaJuridico = lazy(() => import('./pages/GuiaJuridico'));
const Backup = lazy(() => import('./pages/Backup'));
const Contas = lazy(() => import('./pages/Contas'));
const Metas = lazy(() => import('./pages/Metas'));
const Investir = lazy(() => import('./pages/Investir'));
const Importar = lazy(() => import('./pages/Importar'));
const Ajustes = lazy(() => import('./pages/Ajustes'));

function Carregando() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando">
      <div className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
      <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
    </div>
  );
}

function App() {
  // ao ligar/desligar o modo discreto, as telas são recriadas para trocar os valores
  const [discreto] = useDiscreto();
  return (
    <Trava>
    <HashRouter>
      <ProvedorLancamento>
        <Layout>
          <Suspense key={String(discreto)} fallback={<Carregando />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/lancamentos" element={<Lancamentos />} />
              <Route path="/dividas" element={<Dividas />} />
              <Route path="/contas" element={<Contas />} />
              <Route path="/metas" element={<Metas />} />
              <Route path="/importar" element={<Importar />} />
              <Route path="/investir" element={<Investir />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/pendencias" element={<Pendencias />} />
              <Route path="/juridico" element={<GuiaJuridico />} />
              <Route path="/backup" element={<Backup />} />
              <Route path="/ajustes" element={<Ajustes />} />
            </Routes>
          </Suspense>
        </Layout>
        <AvisoPwa />
      </ProvedorLancamento>
    </HashRouter>
    </Trava>
  );
}

pedirArmazenamentoPersistente();
prepararPlataforma();
iniciarSincronizacaoAutomatica();
iniciarEntradaAutomatica();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
