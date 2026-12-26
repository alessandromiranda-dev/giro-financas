/**
 * Um "conector" sabe falar com um serviço de nuvem (Google Drive, OneDrive...).
 * O motor de sincronização não sabe qual é: só pede para entrar, baixar e enviar o arquivo do Giro.
 * Para somar um serviço novo, escreva um conector com estas funções e registre em `CONECTORES`.
 */
export type IdConector = 'google' | 'microsoft';

export interface Conector {
  id: IdConector;
  nome: string;
  /** O app tem o cadastro (client id) deste serviço. */
  configurado(): boolean;
  /** Funciona nesta plataforma (ex.: o login do Google não abre dentro do app Android). */
  disponivelAqui(): boolean;
  /** Pede o acesso. `interativo` = a pessoa clicou (pode abrir a janela de login). */
  entrar(interativo: boolean): Promise<void>;
  /** Tem acesso válido agora, sem precisar abrir janela. */
  conectado(): boolean;
  sair(): Promise<void>;
  /** E-mail da conta, para mostrar em Ajustes. */
  conta(): Promise<string | undefined>;
  /** Conteúdo do arquivo do Giro na nuvem, ou null se ainda não existe. */
  baixar(): Promise<string | null>;
  enviar(conteudo: string): Promise<void>;
  /**
   * Renova o acesso sem pedir login de novo (o token do Google vale só 1 hora).
   * `precisaGesto`: no navegador a renovação abre uma janelinha que some sozinha, e o navegador só
   * deixa abrir janelas logo depois de um toque ou clique da pessoa.
   */
  renovacao?: {
    precisaGesto: boolean;
    /** O acesso vence em breve ou já venceu. */
    precisa(): boolean;
    fazer(dicaConta?: string): Promise<void>;
  };
}

/** O acesso expirou ou foi revogado: é preciso entrar de novo (com um clique). */
export class PrecisaEntrar extends Error {
  constructor() { super('É preciso entrar de novo na conta.'); this.name = 'PrecisaEntrar'; }
}

export const NOME_ARQUIVO = 'giro.dados';
