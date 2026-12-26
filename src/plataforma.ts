import { Capacitor } from '@capacitor/core';
import { ponte } from './desktop';

/**
 * Tudo o que muda de uma plataforma para outra fica aqui.
 * As telas só chamam estas funções e não precisam saber onde o app está rodando.
 *
 * Para levar o Giro a uma plataforma nova (iOS, app de desktop...), o caminho é:
 * 1. ensinar `plataforma()` a reconhecê-la;
 * 2. dizer em `RECURSOS` o que ela sabe fazer;
 * 3. tratar o caso dela em `salvarArquivo` e `prepararPlataforma`, se for diferente das outras.
 */
export type Plataforma = 'android' | 'ios' | 'windows' | 'pwa' | 'navegador';

export function plataforma(): Plataforma {
  if (ponte()) return 'windows';
  const nativa = Capacitor.getPlatform();
  if (nativa === 'android' || nativa === 'ios') return nativa;
  const instalado =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return instalado ? 'pwa' : 'navegador';
}

/** App nativo (APK, futuramente iOS): o código já vem dentro do app, sem service worker. */
export const ehNativo = () => Capacitor.isNativePlatform();

export const NOME_PLATAFORMA: Record<Plataforma, string> = {
  android: 'App Android (APK)',
  ios: 'App iPhone',
  windows: 'Programa para Windows',
  pwa: 'App instalado pelo navegador',
  navegador: 'Navegador',
};

export interface Recursos {
  /** Onde os dados ficam, em palavras simples. */
  ondeFicamOsDados: string;
  /** Como o app recebe versões novas. */
  comoAtualiza: string;
  /** Pode pedir ao navegador que não apague os dados sozinho. */
  armazenamentoPersistente: boolean;
}

export const RECURSOS: Record<Plataforma, Recursos> = {
  android: {
    ondeFicamOsDados: 'dentro do app, neste celular. Só são apagados se você desinstalar o app ou limpar os dados dele.',
    comoAtualiza: 'baixe o APK de novo (link em "Usar em outro aparelho") e instale por cima. Seus dados continuam.',
    armazenamentoPersistente: false,
  },
  ios: {
    ondeFicamOsDados: 'dentro do app, neste aparelho.',
    comoAtualiza: 'pela loja de apps.',
    armazenamentoPersistente: false,
  },
  windows: {
    ondeFicamOsDados: 'dentro do programa, neste computador.',
    comoAtualiza: 'sozinho: baixa a versão nova enquanto você usa e instala quando você fecha o Giro.',
    armazenamentoPersistente: false,
  },
  pwa: {
    ondeFicamOsDados: 'no armazenamento do navegador, neste aparelho.',
    comoAtualiza: 'sozinho: o app procura versão nova sempre que você volta para ele.',
    armazenamentoPersistente: true,
  },
  navegador: {
    ondeFicamOsDados: 'no armazenamento deste navegador, neste aparelho.',
    comoAtualiza: 'sozinho: recarregue a página para pegar a versão nova.',
    armazenamentoPersistente: true,
  },
};

export const LINK_SITE = 'https://alessandromiranda-dev.github.io/giro-financas/';
export const LINK_APK = 'https://github.com/alessandromiranda-dev/giro-financas/releases/download/android-latest/giro.apk';
export const LINK_WINDOWS = 'https://github.com/alessandromiranda-dev/giro-financas/releases/download/windows-latest/Giro-Instalador.exe';

export type ResultadoArquivo = 'baixado' | 'compartilhado' | 'cancelado';

/**
 * Salva um arquivo de texto (ex.: backup).
 * - Navegador e PWA: baixa o arquivo.
 * - Android/iOS: o WebView não baixa arquivos, então abre a janela de compartilhar
 *   do sistema (salvar no Drive, mandar por WhatsApp, e-mail...).
 */
export async function salvarArquivo(nome: string, conteudo: string, tipo = 'application/json'): Promise<ResultadoArquivo> {
  if (!ehNativo()) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return 'baixado';
  }
  const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const { uri } = await Filesystem.writeFile({ path: nome, data: conteudo, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ title: nome, files: [uri], dialogTitle: 'Salvar ou enviar o arquivo' });
    return 'compartilhado';
  } catch {
    // a pessoa fechou a janela de compartilhar sem escolher nada
    return 'cancelado';
  }
}

/**
 * Comportamentos de cada plataforma que valem para o app inteiro. Chamado uma vez, ao abrir.
 * Android: o botão "voltar" do celular volta para a tela anterior (em vez de fechar o app)
 * e só fecha quando já está na primeira tela.
 */
export async function prepararPlataforma() {
  if (plataforma() !== 'android') return;
  const { App } = await import('@capacitor/app');
  App.addListener('backButton', ({ canGoBack }) => {
    // um painel aberto (ex.: "Mais", novo lançamento) fecha primeiro, como em outros apps
    const fechar = document.querySelector<HTMLButtonElement>('[data-fechar-painel]');
    if (fechar) fechar.click();
    else if (canGoBack) window.history.back();
    else App.exitApp();
  });
}

/** Versão do app (package.json) e o commit do build, para saber qual versão está instalada. */
export const VERSAO = __VERSAO__;

/** Digital ou rosto disponível neste aparelho (por enquanto, só no app Android). */
export async function biometriaDisponivel(): Promise<boolean> {
  if (plataforma() !== 'android') return false;
  try {
    const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
    return (await NativeBiometric.isAvailable()).isAvailable;
  } catch {
    return false;
  }
}

/** Pede a digital ou o rosto. Devolve true se a pessoa foi reconhecida. */
export async function confirmarBiometria(motivo: string): Promise<boolean> {
  if (!(await biometriaDisponivel())) return false;
  try {
    const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
    await NativeBiometric.verifyIdentity({ reason: motivo, title: 'Abrir o Giro', negativeButtonText: 'Usar PIN' });
    return true;
  } catch {
    return false;
  }
}
