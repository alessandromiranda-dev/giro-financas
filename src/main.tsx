import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { AvisoPwa, pedirArmazenamentoPersistente } from './components/Pwa';
import { Layout } from './components/Layout';
import { ProvedorLancamento } from './components/NovoLancamento';

// Cada página vira um arquivo separado, baixado só quando é aberta.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Lancamentos = lazy(() => import('./pages/Lancamentos'));
const Dividas = lazy(() => import('./pages/Dividas'));
const Insights = lazy(() => import('./pages/Insights'));
const Pendencias = lazy(() => import('./pages/Pendencias'));
const GuiaJuridico = lazy(() => import('./pages/GuiaJuridico'));
const Backup = lazy(() => import('./pages/Backup'));
const Metas = lazy(() => import('./pages/Metas'));
const Investir = lazy(() => import('./pages/Investir'));
const Importar = lazy(() => import('./pages/Importar'));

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
  return (
    <HashRouter>
      <ProvedorLancamento>
        <Layout>
          <Suspense fallback={<Carregando />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/lancamentos" element={<Lancamentos />} />
              <Route path="/dividas" element={<Dividas />} />
              <Route path="/metas" element={<Metas />} />
              <Route path="/importar" element={<Importar />} />
              <Route path="/investir" element={<Investir />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/pendencias" element={<Pendencias />} />
              <Route path="/juridico" element={<GuiaJuridico />} />
              <Route path="/backup" element={<Backup />} />
            </Routes>
          </Suspense>
        </Layout>
        <AvisoPwa />
      </ProvedorLancamento>
    </HashRouter>
  );
}

pedirArmazenamentoPersistente();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
