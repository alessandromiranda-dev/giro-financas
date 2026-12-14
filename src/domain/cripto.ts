/**
 * Criptografia do Giro, feita com a Web Crypto do próprio navegador (nada sai do aparelho).
 * - PIN da trava: guardamos só um "resumo" (hash PBKDF2 com sal), nunca o PIN.
 * - Backup com senha: AES-GCM com chave derivada da senha (PBKDF2-SHA-256).
 */

const ITERACOES_PIN = 150_000;
const ITERACOES_BACKUP = 310_000; // recomendação da OWASP para PBKDF2-SHA-256

const cod = new TextEncoder();
const dec = new TextDecoder();

export function paraBase64(b: Uint8Array) {
  // em partes, para não estourar a pilha com backups grandes
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}
export const deBase64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aleatorio = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function chaveBase(segredo: string) {
  return crypto.subtle.importKey('raw', cod.encode(segredo), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
}

// ---------- PIN ----------

export interface PinGuardado { sal: string; hash: string; iteracoes: number }

async function resumir(pin: string, sal: BufferSource, iteracoes: number) {
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes }, await chaveBase(pin), 256,
  );
  return paraBase64(new Uint8Array(bits));
}

export async function guardarPin(pin: string): Promise<PinGuardado> {
  const sal = aleatorio(16);
  return { sal: paraBase64(sal), hash: await resumir(pin, sal, ITERACOES_PIN), iteracoes: ITERACOES_PIN };
}

export async function conferirPin(pin: string, g: PinGuardado): Promise<boolean> {
  const hash = await resumir(pin, deBase64(g.sal), g.iteracoes);
  // compara tudo, sem parar no primeiro caractere diferente
  let dif = hash.length ^ g.hash.length;
  for (let i = 0; i < Math.min(hash.length, g.hash.length); i++) dif |= hash.charCodeAt(i) ^ g.hash.charCodeAt(i);
  return dif === 0;
}

/** PIN válido: 4 a 8 números, e não pode ser só um número repetido nem uma sequência simples. */
export function validarPin(pin: string): string | null {
  if (!/^\d{4,8}$/.test(pin)) return 'Use de 4 a 8 números.';
  if (/^(\d)\1+$/.test(pin)) return 'Não use o mesmo número repetido.';
  const seq = '0123456789012345678';
  if (seq.includes(pin) || seq.split('').reverse().join('').includes(pin)) return 'Evite sequências como 1234.';
  return null;
}

/** Espera após errar o PIN: 5 erros = 30 s, e dobra a cada novo erro (até 1 h). */
export function esperaAposErros(erros: number): number {
  if (erros < 5) return 0;
  return Math.min(30_000 * 2 ** (erros - 5), 60 * 60 * 1000);
}

// ---------- Backup com senha ----------

export const MARCA_BACKUP = 'giro-backup-protegido';

interface BackupProtegido { formato: typeof MARCA_BACKUP; versao: 1; sal: string; iv: string; iteracoes: number; dados: string }

async function chaveAes(senha: string, sal: BufferSource, iteracoes: number) {
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes },
    await chaveBase(senha), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function protegerBackup(texto: string, senha: string): Promise<string> {
  const sal = aleatorio(16);
  const iv = aleatorio(12);
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveAes(senha, sal, ITERACOES_BACKUP), cod.encode(texto));
  const b: BackupProtegido = {
    formato: MARCA_BACKUP, versao: 1, sal: paraBase64(sal), iv: paraBase64(iv), iteracoes: ITERACOES_BACKUP,
    dados: paraBase64(new Uint8Array(cifrado)),
  };
  return JSON.stringify(b);
}

export function ehBackupProtegido(texto: string): boolean {
  try { return JSON.parse(texto)?.formato === MARCA_BACKUP; } catch { return false; }
}

export async function abrirBackup(texto: string, senha: string): Promise<string> {
  const b = JSON.parse(texto) as BackupProtegido;
  if (b.formato !== MARCA_BACKUP || b.versao !== 1) throw new Error('Arquivo de backup inválido');
  try {
    const aberto = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: deBase64(b.iv) }, await chaveAes(senha, deBase64(b.sal), b.iteracoes), deBase64(b.dados),
    );
    return dec.decode(aberto);
  } catch {
    throw new Error('Senha errada ou arquivo corrompido.');
  }
}

// ---------- Arquivo da nuvem (sincronização) ----------
// A chave é derivada da "senha da nuvem" uma vez e guardada no aparelho sem poder ser exportada.
// O arquivo vai compactado (gzip) e criptografado (AES-GCM): o Google ou a Microsoft só veem bytes.

export const MARCA_NUVEM = 'giro-nuvem';

export interface CabecalhoNuvem { sal: string; iteracoes: number }

export const novoSal = () => paraBase64(aleatorio(16));

export async function derivarChaveNuvem(senha: string, c: CabecalhoNuvem): Promise<CryptoKey> {
  return chaveAes(senha, deBase64(c.sal), c.iteracoes);
}

async function transformar(dados: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream) {
  const saida = new Blob([dados]).stream().pipeThrough(t);
  return new Uint8Array(await new Response(saida).arrayBuffer());
}

export async function fecharNuvem(texto: string, chave: CryptoKey, c: CabecalhoNuvem): Promise<string> {
  const iv = aleatorio(12);
  const compacto = await transformar(cod.encode(texto) as Uint8Array<ArrayBuffer>, new CompressionStream('gzip'));
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, compacto);
  return JSON.stringify({ formato: MARCA_NUVEM, versao: 1, ...c, iv: paraBase64(iv), dados: paraBase64(new Uint8Array(cifrado)) });
}

export function lerCabecalhoNuvem(arquivo: string): CabecalhoNuvem {
  const a = JSON.parse(arquivo);
  if (a?.formato !== MARCA_NUVEM || a.versao !== 1) throw new Error('Arquivo da nuvem inválido');
  return { sal: a.sal, iteracoes: a.iteracoes };
}

export async function abrirNuvem(arquivo: string, chave: CryptoKey): Promise<string> {
  const a = JSON.parse(arquivo);
  if (a?.formato !== MARCA_NUVEM) throw new Error('Arquivo da nuvem inválido');
  let aberto: ArrayBuffer;
  try {
    aberto = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(a.iv) }, chave, deBase64(a.dados));
  } catch {
    throw new SenhaNuvemErrada();
  }
  return dec.decode(await transformar(new Uint8Array(aberto), new DecompressionStream('gzip')));
}

export class SenhaNuvemErrada extends Error {
  constructor() { super('Senha da nuvem errada.'); this.name = 'SenhaNuvemErrada'; }
}

export const ITERACOES_NUVEM = ITERACOES_BACKUP;
