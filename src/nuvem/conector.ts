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
}

/** O acesso expirou ou foi revogado: é preciso entrar de novo (com um clique). */
export class PrecisaEntrar extends Error {
  constructor() { super('É preciso entrar de novo na conta.'); this.name = 'PrecisaEntrar'; }
}

export const NOME_ARQUIVO = 'giro.dados';
