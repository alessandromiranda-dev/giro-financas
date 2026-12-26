import { ponte, type Resposta } from '../desktop';
import { PrecisaEntrar, type Conector } from './conector';

/**
 * Google Drive no programa de Windows. O login abre no navegador da pessoa e o acesso fica guardado
 * no processo principal (`desktop/google.cjs`), que o renova sozinho: não precisa entrar de novo a cada hora.
 */
const p = () => ponte()!.google;
let conectado = ponte()?.google.situacao.conectado ?? false;

async function valor<T>(r: Promise<Resposta<T>>): Promise<T> {
  const x = await r;
  if (x.erro === undefined) return x.valor;
  if (!x.precisaEntrar) throw new Error(x.erro);
  conectado = false;
  throw new PrecisaEntrar();
}

async function entrar() {
  await valor(p().entrar());
  conectado = true;
}

export const googleDesktop: Conector = {
  id: 'google',
  nome: 'Google Drive',
  configurado: () => p().situacao.configurado,
  disponivelAqui: () => true,
  conectado: () => conectado,
  async entrar(interativo) {
    if (conectado) return;
    if (!interativo) throw new PrecisaEntrar();
    await entrar();
  },
  async sair() { conectado = false; await valor(p().sair()); },
  conta: () => valor(p().conta()).catch(() => undefined),
  baixar: () => valor(p().baixar()),
  enviar: (conteudo) => valor(p().enviar(conteudo)),
};
