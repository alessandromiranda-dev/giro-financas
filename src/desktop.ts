/** Ponte com o programa de Windows (`desktop/preload.cjs`). Só existe quando o Giro roda nele. */
export type Resposta<T> = { valor: T; erro?: undefined } | { erro: string; precisaEntrar?: boolean };

export interface PonteDesktop {
  google: {
    situacao: { configurado: boolean; conectado: boolean };
    entrar(): Promise<Resposta<void>>;
    sair(): Promise<Resposta<void>>;
    conta(): Promise<Resposta<string | undefined>>;
    baixar(): Promise<Resposta<string | null>>;
    enviar(conteudo: string): Promise<Resposta<void>>;
  };
  arquivo: {
    nome(): Promise<Resposta<string | null>>;
    escolher(): Promise<Resposta<string | null>>;
    ler(): Promise<Resposta<string | null>>;
    desligar(): Promise<Resposta<void>>;
    aoMudar(f: () => void): void;
  };
}
declare global {
  interface Window { giroDesktop?: PonteDesktop }
}

export const ponte = () => (typeof window === 'undefined' ? undefined : window.giroDesktop);
