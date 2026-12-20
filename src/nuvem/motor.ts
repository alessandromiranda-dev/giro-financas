import { useEffect, useState } from 'react';
import { aplicarNuvem, apagarLocal, EVENTO_MUDOU, fotoLocal, gravarLocal, lerLocal } from '../db/db';
import {
  abrirNuvem, derivarChaveNuvem, fecharNuvem, ITERACOES_NUVEM, lerCabecalhoNuvem, novoSal, SenhaNuvemErrada, type CabecalhoNuvem,
} from '../domain/cripto';
import { diferenca, fotoVazia, lerFoto, mesclar, mesmoConteudo } from '../domain/sincronia';
import { PrecisaEntrar, type Conector, type IdConector } from './conector';
import { google } from './google';
import { microsoft } from './microsoft';

/**
 * Motor da sincronização ("offline primeiro"):
 * 1. o app sempre grava primeiro no aparelho, com ou sem internet;
 * 2. quando há conexão, baixa o arquivo da nuvem, junta com o do aparelho (vence a mudança mais recente),
 *    grava aqui o que veio de fora e envia a versão junta de volta.
 * O arquivo vai criptografado com a "senha da nuvem": o serviço de nuvem só guarda bytes ilegíveis.
 */

export const CONECTORES: Record<IdConector, Conector | null> = { google, microsoft };

interface Estado {
  conector: IdConector | null;
  conta?: string;
  cabecalho?: CabecalhoNuvem;
  ultima?: number;
}

export type Fase = 'desligada' | 'precisa-senha' | 'ociosa' | 'sincronizando' | 'precisa-entrar' | 'erro';
export interface Situacao { fase: Fase; estado: Estado; mensagem?: string; arquivoExiste?: boolean }

const CHAVE_ESTADO = 'giro-nuvem';
const EVENTO = 'giro-nuvem';
const lerEstado = (): Estado => { try { return JSON.parse(localStorage.getItem(CHAVE_ESTADO) ?? '') ?? { conector: null }; } catch { return { conector: null }; } };
const salvarEstado = (e: Estado) => localStorage.setItem(CHAVE_ESTADO, JSON.stringify(e));

let situacao: Situacao = { fase: lerEstado().conector ? 'ociosa' : 'desligada', estado: lerEstado() };
function mudar(s: Partial<Situacao>) {
  situacao = { ...situacao, ...s, estado: lerEstado() };
  window.dispatchEvent(new CustomEvent(EVENTO));
}

const conectorAtual = () => { const id = lerEstado().conector; return id ? CONECTORES[id] : null; };
const chave = () => lerLocal<CryptoKey>('chave-nuvem');

/** Passo 1: entrar na conta (abre a janela do serviço) e ver se já existe arquivo do Giro lá. */
export async function entrar(id: IdConector) {
  const c = CONECTORES[id];
  if (!c) throw new Error('Serviço ainda não disponível.');
  await c.entrar(true);
  const arquivo = await c.baixar();
  salvarEstado({ conector: id, conta: await c.conta() });
  mudar({ fase: 'precisa-senha', arquivoExiste: !!arquivo, mensagem: undefined });
}

/** Passo 2: senha da nuvem. Se já existe arquivo, confere a senha abrindo ele; se não, cria. */
export async function definirSenha(senha: string) {
  const c = conectorAtual();
  if (!c) throw new Error('Entre na conta primeiro.');
  const arquivo = await c.baixar();
  const cabecalho = arquivo ? lerCabecalhoNuvem(arquivo) : { sal: novoSal(), iteracoes: ITERACOES_NUVEM };
  const k = await derivarChaveNuvem(senha, cabecalho);
  if (arquivo) await abrirNuvem(arquivo, k); // senha errada: lança SenhaNuvemErrada
  await gravarLocal('chave-nuvem', k);
  salvarEstado({ ...lerEstado(), cabecalho });
  mudar({ fase: 'ociosa' });
  await sincronizar(true);
}

export async function desligar() {
  await conectorAtual()?.sair();
  await apagarLocal('chave-nuvem');
  localStorage.removeItem(CHAVE_ESTADO);
  mudar({ fase: 'desligada', mensagem: undefined, arquivoExiste: undefined });
}

let emAndamento: Promise<void> | null = null;

/** Sincroniza agora. `interativo` = a pessoa clicou (pode abrir a janela de login se o acesso expirou). */
export function sincronizar(interativo = false): Promise<void> {
  emAndamento ??= rodar(interativo).finally(() => { emAndamento = null; });
  return emAndamento;
}

async function rodar(interativo: boolean) {
  const c = conectorAtual();
  const k = await chave();
  const { cabecalho } = lerEstado();
  if (!c) return;
  if (!k || !cabecalho) return mudar({ fase: 'precisa-senha' });
  if (!navigator.onLine) return mudar({ fase: 'ociosa', mensagem: 'Sem internet: as mudanças ficam guardadas no aparelho e sobem quando a conexão voltar.' });
  mudar({ fase: 'sincronizando', mensagem: undefined });
  try {
    await c.entrar(interativo);
    const arquivo = await c.baixar();
    const remota = arquivo ? lerFoto(await abrirNuvem(arquivo, k)) : fotoVazia(0);
    const local = await fotoLocal();
    const junta = mesclar(local, remota);
    const d = diferenca(local, junta);
    await aplicarNuvem(d.gravar, d.apagar, junta.excluidos);
    if (!arquivo || !mesmoConteudo(junta, remota)) await c.enviar(await fecharNuvem(JSON.stringify(junta), k, cabecalho));
    salvarEstado({ ...lerEstado(), ultima: Date.now() });
    mudar({ fase: 'ociosa' });
  } catch (e) {
    if (e instanceof PrecisaEntrar) return mudar({ fase: 'precisa-entrar', mensagem: 'O acesso à nuvem expirou. Toque em "Sincronizar agora" para entrar de novo.' });
    if (e instanceof SenhaNuvemErrada) {
      // a senha foi trocada em outro aparelho: pede a nova
      await apagarLocal('chave-nuvem');
      return mudar({ fase: 'precisa-senha', arquivoExiste: true, mensagem: 'A senha da nuvem mudou em outro aparelho. Digite a senha atual.' });
    }
    mudar({ fase: 'erro', mensagem: (e as Error).message });
  }
}

/** Sincroniza sozinho: logo depois de mudanças, ao voltar a internet e ao voltar para o app. Sem abrir janelas. */
export function iniciarSincronizacaoAutomatica() {
  let espera: ReturnType<typeof setTimeout> | undefined;
  const logo = (ms: number) => {
    if (!lerEstado().conector || !conectorAtual()?.conectado()) return;
    clearTimeout(espera);
    espera = setTimeout(() => sincronizar(false), ms);
  };
  window.addEventListener(EVENTO_MUDOU, () => logo(3000));
  window.addEventListener('online', () => logo(500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') logo(500); });
  setInterval(() => logo(0), 5 * 60 * 1000);
  logo(1000);
}

export function useNuvem(): Situacao {
  const [s, setS] = useState(situacao);
  useEffect(() => {
    const ouvir = () => setS(situacao);
    window.addEventListener(EVENTO, ouvir);
    return () => window.removeEventListener(EVENTO, ouvir);
  }, []);
  return s;
}
