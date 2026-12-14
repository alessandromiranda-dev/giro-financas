import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import { apagarTudo, EVENTO_TRAVAR, lerSeguranca, tentarPin, useSeguranca } from '../seguranca';
import { confirmarBiometria } from '../plataforma';

/**
 * Trava do app: com um PIN criado em Ajustes, o Giro abre travado e trava de novo
 * quando fica um tempo em segundo plano. Enquanto travado, as telas nem são montadas.
 */
export function Trava({ children }: { children: ReactNode }) {
  const cfg = useSeguranca();
  const [travado, setTravado] = useState(() => !!lerSeguranca().pin);
  const escondidoEm = useRef<number | null>(null);

  useEffect(() => {
    const mudou = () => {
      if (document.visibilityState === 'hidden') { escondidoEm.current = Date.now(); return; }
      const c = lerSeguranca();
      if (c.pin && escondidoEm.current !== null && Date.now() - escondidoEm.current >= c.bloquearApos * 1000) setTravado(true);
      escondidoEm.current = null;
    };
    const travar = () => { if (lerSeguranca().pin) setTravado(true); };
    document.addEventListener('visibilitychange', mudou);
    window.addEventListener(EVENTO_TRAVAR, travar);
    return () => { document.removeEventListener('visibilitychange', mudou); window.removeEventListener(EVENTO_TRAVAR, travar); };
  }, []);

  if (travado && cfg.pin) return <TelaTrava onAbrir={() => setTravado(false)} />;
  return <>{children}</>;
}

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'apagar'] as const;
const logo = `${import.meta.env.BASE_URL}icon.svg`;

function TelaTrava({ onAbrir }: { onAbrir: () => void }) {
  const cfg = useSeguranca();
  const tamanho = cfg.pin?.tamanho ?? 4;
  const [pin, setPin] = useState('');
  const [erro, setErro] = useState('');
  const [conferindo, setConferindo] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  const [esqueci, setEsqueci] = useState(false);
  const espera = Math.max(0, Math.ceil((cfg.bloqueadoAte - agora) / 1000));

  useEffect(() => {
    if (cfg.bloqueadoAte <= Date.now()) return;
    const t = setInterval(() => setAgora(Date.now()), 500);
    return () => clearInterval(t);
  }, [cfg.bloqueadoAte]);

  const usarBiometria = useCallback(async () => {
    if (await confirmarBiometria('Confirme que é você para abrir o Giro')) onAbrir();
  }, [onAbrir]);

  // com a digital ligada, já pede ao abrir a tela
  useEffect(() => { if (cfg.biometria) usarBiometria(); }, [cfg.biometria, usarBiometria]);

  const conferir = useCallback(async (tentativa: string) => {
    setConferindo(true);
    const r = await tentarPin(tentativa);
    setConferindo(false);
    if (r === 'certo') return onAbrir();
    setPin('');
    const c = lerSeguranca();
    setAgora(Date.now());
    setErro(r === 'aguarde' || c.bloqueadoAte > Date.now() ? 'Muitas tentativas erradas.' : `PIN errado. ${Math.max(0, 5 - c.erros)} tentativa(s) antes de esperar.`);
  }, [onAbrir]);

  const digitar = (t: (typeof TECLAS)[number]) => {
    if (conferindo || espera > 0) return;
    if (t === 'apagar') return setPin((p) => p.slice(0, -1));
    if (t === 'bio') return usarBiometria();
    setErro('');
    const novo = (pin + t).slice(0, 8);
    setPin(novo);
    if (novo.length === tamanho) conferir(novo);
  };

  // teclado físico (computador)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) digitar(e.key as (typeof TECLAS)[number]);
      else if (e.key === 'Backspace') digitar('apagar');
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-slate-50 px-6" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }} role="dialog" aria-label="App travado">
      <img src={logo} alt="" className="h-14 w-14 rounded-2xl" />
      <div className="text-center">
        <h1 className="flex items-center justify-center gap-2 text-lg font-semibold text-slate-900"><Lock size={18} /> Giro travado</h1>
        <p className="mt-1 text-sm text-slate-500">Digite seu PIN para abrir.</p>
      </div>
      <div className="flex gap-3" aria-label={`${pin.length} de ${tamanho} números digitados`}>
        {Array.from({ length: tamanho }, (_, i) => (
          <span key={i} className={`h-3.5 w-3.5 rounded-full transition ${i < pin.length ? 'bg-emerald-600' : 'bg-slate-300'}`} />
        ))}
      </div>
      <p className="min-h-[1.25rem] text-center text-sm text-red-600" role="alert">
        {espera > 0 ? `Muitas tentativas erradas. Aguarde ${espera} s.` : erro}
      </p>
      <div className="grid w-full max-w-[18rem] grid-cols-3 gap-3">
        {TECLAS.map((t) => {
          if (t === 'bio' && !cfg.biometria) return <span key={t} />;
          return (
            <button
              key={t}
              type="button"
              disabled={espera > 0 && t !== 'bio'}
              aria-label={t === 'apagar' ? 'Apagar' : t === 'bio' ? 'Usar digital' : t}
              onClick={() => digitar(t)}
              className="flex h-16 items-center justify-center rounded-2xl bg-superficie text-2xl font-medium text-slate-800 shadow-sm transition active:scale-95 disabled:opacity-40"
            >
              {t === 'apagar' ? <Delete size={22} /> : t === 'bio' ? <Fingerprint size={26} className="text-emerald-700" /> : t}
            </button>
          );
        })}
      </div>
      {!esqueci ? (
        <button type="button" className="text-sm text-slate-500 underline" onClick={() => setEsqueci(true)}>Esqueci o PIN</button>
      ) : (
        <div className="w-full max-w-sm space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p>
            O PIN não pode ser recuperado, porque nada fica guardado fora do aparelho. A única saída é <strong>apagar todos os dados
            do Giro neste aparelho</strong> e começar de novo. Se você tem um backup, poderá importá-lo depois.
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn-sec flex-1" onClick={() => setEsqueci(false)}>Cancelar</button>
            <button type="button" className="btn-perigo flex-1" onClick={() => apagarTudo()}>Apagar tudo</button>
          </div>
        </div>
      )}
    </div>
  );
}
