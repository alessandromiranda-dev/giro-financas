import { aplicarNuvem, apagarLocal, EVENTO_MUDOU, EVENTO_RECEBEU, fotoLocal, gravarLocal, lerLocal } from './db/db';
import { ponte, type Resposta } from './desktop';
import { diferenca, lerFoto, mesclar, mesmoConteudo } from './domain/sincronia';

/**
 * Entrada de dados por arquivo: alguém (ou o Claude) prepara uma "foto" no mesmo formato da
 * sincronização e o app junta com o que já está no aparelho. Em cada registro vence a mudança mais
 * recente, então nada do que a pessoa digitou depois é perdido.
 *
 * - No celular ou em qualquer navegador: a pessoa escolhe o arquivo em Backup.
 * - No computador (Chrome e Edge): o arquivo fica "ligado" e é relido ao abrir e ao voltar para o app.
 * - No programa de Windows: funciona nos dois sentidos. Relê na hora em que o arquivo muda e grava nele o que
 *   mudou no app ou chegou da nuvem.
 * - Na pasta do computador (Giro.html): o `dados.js` ao lado define `window.GIRO_DADOS`.
 */
interface ArquivoLigado {
  name: string;
  getFile(): Promise<File>;
  queryPermission?(o: { mode: 'read' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'read' }): Promise<PermissionState>;
}
declare global {
  interface Window {
    GIRO_DADOS?: unknown;
    showOpenFilePicker?(o: object): Promise<ArquivoLigado[]>;
  }
}

/** Junta a foto com os dados do aparelho. Devolve true se algo mudou. */
export async function receberFoto(foto: unknown): Promise<boolean> {
  const recebida = lerFoto(JSON.stringify(foto));
  const local = await fotoLocal();
  const junta = mesclar(local, recebida);
  if (mesmoConteudo(junta, mesclar(local, local))) return false;
  const d = diferenca(local, junta);
  await aplicarNuvem(d.gravar, d.apagar, junta.excluidos);
  // avisa a sincronização, para o que chegou subir também para os outros aparelhos
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENTO_MUDOU));
  return true;
}

export async function receberTexto(texto: string): Promise<boolean> {
  let foto: unknown;
  try { foto = JSON.parse(texto); } catch { throw new Error('Este arquivo não é de dados do Giro.'); }
  if (!(foto as { tabelas?: unknown } | null)?.tabelas) throw new Error('Este arquivo não é de dados do Giro. Se for um backup, use Importar backup.');
  return receberFoto(foto);
}

export async function receberDadosDaPasta() {
  if (!window.GIRO_DADOS) return;
  try {
    await receberFoto(window.GIRO_DADOS);
  } catch (e) {
    console.error('dados.js não pôde ser lido:', e);
  }
}

// ---------- Arquivo ligado (computador) ----------

const CHAVE = 'arquivo-entrada';
export const podeLigarArquivo = () => typeof window !== 'undefined' && (!!ponte() || !!window.showOpenFilePicker);

/** No programa de Windows, o caminho do arquivo fica com o programa; no navegador, o app guarda o acesso. */
async function daPonte<T>(r: Promise<Resposta<T>>): Promise<T> {
  const x = await r;
  if (x.erro !== undefined) throw new Error(x.erro);
  return x.valor;
}

export async function arquivoLigado(): Promise<{ name: string } | undefined> {
  const p = ponte();
  if (!p) return lerLocal<ArquivoLigado>(CHAVE);
  const name = await daPonte(p.arquivo.nome());
  return name ? { name } : undefined;
}

export async function desligarArquivo() {
  const p = ponte();
  await (p ? daPonte(p.arquivo.desligar()) : apagarLocal(CHAVE));
}

/** A pessoa escolhe o arquivo; o app guarda o acesso para ler de novo sozinho. Devolve false se cancelou. */
export async function ligarArquivo(): Promise<boolean> {
  const p = ponte();
  if (p) {
    const texto = await daPonte(p.arquivo.escolher());
    if (texto === null) return false;
    await receberTexto(texto);
    await devolverAoArquivo(texto);
    return true;
  }
  let arquivo: ArquivoLigado;
  try {
    [arquivo] = await window.showOpenFilePicker!({ types: [{ description: 'Dados do Giro', accept: { 'application/json': ['.json'] } }] });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return false;
    throw e;
  }
  await receberTexto(await (await arquivo.getFile()).text());
  await gravarLocal(CHAVE, arquivo);
  return true;
}

/** Grava no arquivo ligado o que ele ainda não tem. `lido` é o texto que acabou de ser juntado ao app. */
async function devolverAoArquivo(lido: string) {
  const doArquivo = lerFoto(lido);
  const junta = mesclar(await fotoLocal(), doArquivo);
  if (!mesmoConteudo(junta, doArquivo)) await daPonte(ponte()!.arquivo.gravar(JSON.stringify(junta, null, 1), lido));
}

export type Leitura = 'sem-arquivo' | 'sem-permissao' | 'igual' | 'atualizado';

/** Lê o arquivo ligado. Só pede permissão quando a pessoa clicou (`interativo`). */
export async function lerArquivoLigado(interativo = false): Promise<Leitura> {
  const p = ponte();
  if (p) {
    const texto = await daPonte(p.arquivo.ler());
    if (texto === null) return 'sem-arquivo';
    const mudou = await receberTexto(texto);
    await devolverAoArquivo(texto);
    return mudou ? 'atualizado' : 'igual';
  }
  const arquivo = await lerLocal<ArquivoLigado>(CHAVE);
  if (!arquivo) return 'sem-arquivo';
  let permissao = (await arquivo.queryPermission?.({ mode: 'read' })) ?? 'granted';
  if (permissao !== 'granted' && interativo) permissao = (await arquivo.requestPermission?.({ mode: 'read' })) ?? 'granted';
  if (permissao !== 'granted') return 'sem-permissao';
  return (await receberTexto(await (await arquivo.getFile()).text())) ? 'atualizado' : 'igual';
}

export function iniciarEntradaAutomatica() {
  receberDadosDaPasta();
  if (!podeLigarArquivo()) return;
  const ler = () => { lerArquivoLigado().catch((e) => console.warn('Arquivo ligado não pôde ser lido:', e)); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ler(); });
  window.addEventListener('focus', ler);
  const p = ponte();
  if (p) {
    p.arquivo.aoMudar(ler);
    // o que muda no app ou chega da nuvem volta para o arquivo (espera juntar mudanças seguidas)
    let espera: ReturnType<typeof setTimeout> | undefined;
    const devolver = () => { clearTimeout(espera); espera = setTimeout(ler, 1000); };
    window.addEventListener(EVENTO_MUDOU, devolver);
    window.addEventListener(EVENTO_RECEBEU, devolver);
  }
  ler();
}
