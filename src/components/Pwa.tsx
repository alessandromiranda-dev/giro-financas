import { useEffect, useState } from 'react';
import { CircleCheck, Download } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

/** Evento que Chrome/Edge disparam quando o site pode ser instalado. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const jaInstalado = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  // Safari no iPhone usa esta propriedade
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Botão "Instalar app" no topo.
 * - Android / Windows / Mac / Linux (Chrome, Edge): abre o instalador nativo.
 * - iPhone / iPad (Safari): mostra como adicionar à Tela de Início.
 */
export function InstalarApp() {
  const [evento, setEvento] = useState<BeforeInstallPromptEvent | null>(null);
  const [instalado, setInstalado] = useState(jaInstalado());
  const [dicaIOS, setDicaIOS] = useState(false);

  useEffect(() => {
    const antes = (e: Event) => {
      e.preventDefault(); // guardamos o evento para disparar no clique do botão
      setEvento(e as BeforeInstallPromptEvent);
    };
    const depois = () => { setInstalado(true); setEvento(null); };
    window.addEventListener('beforeinstallprompt', antes);
    window.addEventListener('appinstalled', depois);
    return () => {
      window.removeEventListener('beforeinstallprompt', antes);
      window.removeEventListener('appinstalled', depois);
    };
  }, []);

  if (instalado) return null;

  if (evento) {
    return (
      <button
        className="btn-sec h-9 px-3 text-emerald-700"
        onClick={async () => {
          await evento.prompt();
          const { outcome } = await evento.userChoice;
          if (outcome === 'accepted') setInstalado(true);
          setEvento(null);
        }}
      >
        <Download size={16} /> Instalar
      </button>
    );
  }

  if (ehIOS()) {
    return (
      <div className="relative">
        <button className="btn-sec h-9 px-3 text-emerald-700" onClick={() => setDicaIOS((v) => !v)}>
          <Download size={16} /> Instalar
        </button>
        {dicaIOS && (
          <div className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-slate-200 bg-superficie p-3 text-sm text-slate-700 shadow-lg">
            No Safari, toque em <strong>Compartilhar</strong> (quadrado com seta ↑) e depois em <strong>Adicionar à Tela de Início</strong>.
          </div>
        )}
      </div>
    );
  }

  return null;
}

/** Avisos do service worker: app pronto offline e nova versão instalada. */
export function AvisoPwa() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      // Procura versão nova a cada hora com o app aberto e, principalmente, sempre que ele
      // volta para a tela: no celular o app instalado fica em segundo plano e não recarrega.
      // Quando há versão nova, ela é instalada e a página recarrega sozinha (autoUpdate).
      const procurar = () => { if (navigator.onLine) reg.update().catch(() => {}); };
      setInterval(procurar, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') procurar(); });
      window.addEventListener('focus', procurar);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    const t = setTimeout(() => setOfflineReady(false), 5000);
    return () => clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  if (!offlineReady) return null;
  return (
    <div className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-slate-900 px-4 py-2 text-sm text-slate-50 shadow-lg md:bottom-6">
      <CircleCheck size={16} className="text-emerald-500" /> App pronto para funcionar offline
    </div>
  );
}

/**
 * Pede ao navegador que não apague os dados sozinho (quando falta espaço).
 * Retorna true se o armazenamento está protegido.
 */
export async function pedirArmazenamentoPersistente(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
