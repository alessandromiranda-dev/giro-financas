import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';

export type Tema = 'claro' | 'escuro' | 'sistema';

/** Mesma chave usada pelo script em index.html, que aplica o tema antes de a página aparecer. */
const CHAVE = 'giro-tema';
const COR_BARRA = { claro: '#ffffff', escuro: '#131c2e' };

const lerTema = (): Tema => {
  const t = localStorage.getItem(CHAVE);
  return t === 'claro' || t === 'escuro' ? t : 'sistema';
};

const sistemaEscuro = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

function aplicar(tema: Tema) {
  const escuro = tema === 'escuro' || (tema === 'sistema' && sistemaEscuro());
  document.documentElement.classList.toggle('dark', escuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_BARRA[escuro ? 'escuro' : 'claro']);
}

/** Tema escolhido e função para trocar. Em "sistema", acompanha a configuração do aparelho. */
export function useTema(): [Tema, (t: Tema) => void] {
  const [tema, setTema] = useState<Tema>(lerTema);

  useEffect(() => {
    aplicar(tema);
    if (tema !== 'sistema') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const mudou = () => aplicar('sistema');
    mq.addEventListener('change', mudou);
    return () => mq.removeEventListener('change', mudou);
  }, [tema]);

  // mantém várias instâncias (menu lateral e "Mais") em sincronia
  useEffect(() => {
    const ouvir = (e: StorageEvent | CustomEvent) => {
      if (e instanceof StorageEvent && e.key !== CHAVE) return;
      setTema(lerTema());
    };
    window.addEventListener('storage', ouvir);
    window.addEventListener(CHAVE, ouvir as EventListener);
    return () => {
      window.removeEventListener('storage', ouvir);
      window.removeEventListener(CHAVE, ouvir as EventListener);
    };
  }, []);

  const trocar = (t: Tema) => {
    if (t === 'sistema') localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, t);
    setTema(t);
    window.dispatchEvent(new CustomEvent(CHAVE));
  };

  return [tema, trocar];
}

const OPCOES: { valor: Tema; rotulo: string; icone: LucideIcon }[] = [
  { valor: 'claro', rotulo: 'Claro', icone: Sun },
  { valor: 'escuro', rotulo: 'Escuro', icone: Moon },
  { valor: 'sistema', rotulo: 'Automático', icone: Monitor },
];

export function SeletorTema() {
  const [tema, trocar] = useTema();
  return (
    <div role="radiogroup" aria-label="Aparência" className="flex w-full rounded-xl bg-slate-100 p-1">
      {OPCOES.map(({ valor, rotulo, icone: Icone }) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={tema === valor}
          onClick={() => trocar(valor)}
          className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-medium transition ${
            tema === valor ? 'bg-superficie text-slate-900 shadow-sm dark:bg-slate-200' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Icone size={16} />
          <span className="w-full truncate text-center">{rotulo}</span>
        </button>
      ))}
    </div>
  );
}
