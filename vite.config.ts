import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

// No GitHub Pages o site fica em https://<usuario>.github.io/giro-financas/
// O workflow de deploy define BASE_PATH; localmente usamos a raiz.
// COMPUTADOR=1 gera a pasta que abre com dois cliques no Giro.html, sem servidor (veja `npm run build:computador`).
const computador = process.env.COMPUTADOR === '1';
// WINDOWS=1 gera as telas do programa de Windows (pasta `desktop/`), que as serve por um endereço próprio.
const windows = process.env.WINDOWS === '1';
const base = computador ? './' : process.env.BASE_PATH ?? '/';

/**
 * Aberto direto do disco (file://), o navegador recusa `<script type="module">`.
 * Aqui o app vira um script comum, carregado depois do `dados.js` (que pode nem existir).
 */
const abrirDoDisco = (): Plugin => ({
  name: 'giro-abrir-do-disco',
  enforce: 'post',
  transformIndexHtml: (html) =>
    html
      .replace(/<script type="module" crossorigin/g, '<script defer src="./dados.js"></script>\n    <script defer')
      .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
});

// Versão mostrada em Ajustes → Sobre: número do package.json + commit do build (no GitHub Actions).
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const commit = process.env.GITHUB_SHA?.slice(0, 7);
const versao = commit ? `${version} (${commit})` : version;

export default defineConfig({
  base,
  define: { __VERSAO__: JSON.stringify(versao) },
  plugins: [
    react(),
    ...(computador ? [abrirDoDisco()] : []),
    VitePWA({
      // No app Android (Capacitor) os arquivos já vêm dentro do app: sem service worker.
      disable: process.env.CAPACITOR === '1' || computador || windows,
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: 'Giro: Finanças Pessoais',
        short_name: 'Giro',
        description: 'Controle seu dinheiro, priorize dívidas e acompanhe pendências no SPC/Serasa.',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        theme_color: '#047857',
        background_color: '#f1f5f9',
        categories: ['finance', 'productivity'],
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // guarda todo o app no aparelho para funcionar offline
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // o Radar de Confluências (sinais/) e a Arena de Estratégias (arena/) são outros apps:
        // o service worker do Giro não deve capturá-los
        navigateFallbackDenylist: [/\/(sinais|arena)(\/|$)/, /privacidade\.html$/],
      },
    }),
  ],
  build: computador
    ? {
        outDir: 'dist-computador',
        chunkSizeWarningLimit: 2000,
        rollupOptions: { output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'arquivos/giro.js', assetFileNames: 'arquivos/giro[extname]' } },
      }
    : windows ? { outDir: 'desktop/app' } : {},
  test: { environment: 'node' },
} as any);
