import { useEffect, useState } from 'react';
import { conferirPin, esperaAposErros, guardarPin, type PinGuardado } from './domain/cripto';
import { definirDiscreto } from './domain/fluxo';

/**
 * Ajustes de segurança, guardados só neste aparelho (fora do backup).
 * A trava impede que outra pessoa abra o app; os dados em si continuam no armazenamento do aparelho.
 */
export interface ConfigSeguranca {
  pin?: PinGuardado & { tamanho: number };
  biometria: boolean;
  /** Segundos com o app em segundo plano até travar de novo. */
  bloquearApos: number;
  erros: number;
  bloqueadoAte: number;
}

const CHAVE = 'giro-seguranca';
const CHAVE_DISCRETO = 'giro-discreto';
const EVENTO = 'giro-seguranca';
export const EVENTO_TRAVAR = 'giro-travar';

const PADRAO: ConfigSeguranca = { biometria: false, bloquearApos: 60, erros: 0, bloqueadoAte: 0 };

export function lerSeguranca(): ConfigSeguranca {
  try {
    return { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') };
  } catch {
    return PADRAO;
  }
}

function salvar(c: ConfigSeguranca) {
  localStorage.setItem(CHAVE, JSON.stringify(c));
  window.dispatchEvent(new CustomEvent(EVENTO));
}

export const atualizarSeguranca = (mudanca: Partial<ConfigSeguranca>) => salvar({ ...lerSeguranca(), ...mudanca });

export async function definirPin(pin: string) {
  atualizarSeguranca({ pin: { ...(await guardarPin(pin)), tamanho: pin.length }, erros: 0, bloqueadoAte: 0 });
}

export function removerPin() {
  atualizarSeguranca({ pin: undefined, biometria: false, erros: 0, bloqueadoAte: 0 });
}

export type ResultadoPin = 'certo' | 'errado' | 'aguarde';

/** Confere o PIN contando os erros; depois de 5 erros seguidos, o app pede para esperar. */
export async function tentarPin(pin: string): Promise<ResultadoPin> {
  const c = lerSeguranca();
  if (!c.pin) return 'certo';
  if (Date.now() < c.bloqueadoAte) return 'aguarde';
  if (await conferirPin(pin, c.pin)) {
    atualizarSeguranca({ erros: 0, bloqueadoAte: 0 });
    return 'certo';
  }
  const erros = c.erros + 1;
  atualizarSeguranca({ erros, bloqueadoAte: Date.now() + esperaAposErros(erros) });
  return 'errado';
}

export const travarAgora = () => window.dispatchEvent(new CustomEvent(EVENTO_TRAVAR));

export function useSeguranca(): ConfigSeguranca {
  const [c, setC] = useState(lerSeguranca);
  useEffect(() => {
    const ouvir = (e: Event) => { if (!(e instanceof StorageEvent) || e.key === CHAVE) setC(lerSeguranca()); };
    window.addEventListener(EVENTO, ouvir);
    window.addEventListener('storage', ouvir);
    return () => { window.removeEventListener(EVENTO, ouvir); window.removeEventListener('storage', ouvir); };
  }, []);
  return c;
}

// ---------- Modo discreto ----------

const lerDiscreto = () => localStorage.getItem(CHAVE_DISCRETO) === '1';
definirDiscreto(lerDiscreto());

/** Esconde os valores em reais em todas as telas (para usar o app em público). */
export function useDiscreto(): [boolean, (v: boolean) => void] {
  const [d, setD] = useState(lerDiscreto);
  useEffect(() => {
    const ouvir = () => setD(lerDiscreto());
    window.addEventListener(CHAVE_DISCRETO, ouvir);
    return () => window.removeEventListener(CHAVE_DISCRETO, ouvir);
  }, []);
  const mudar = (v: boolean) => {
    if (v) localStorage.setItem(CHAVE_DISCRETO, '1');
    else localStorage.removeItem(CHAVE_DISCRETO);
    definirDiscreto(v);
    window.dispatchEvent(new CustomEvent(CHAVE_DISCRETO));
  };
  return [d, mudar];
}

/** "Esqueci o PIN": apaga tudo deste aparelho e recomeça. */
export async function apagarTudo() {
  const { db } = await import('./db/db');
  await db.delete();
  Object.keys(localStorage).filter((k) => k.startsWith('giro-')).forEach((k) => localStorage.removeItem(k));
  // recomeça na tela inicial
  window.location.replace(window.location.pathname);
}
