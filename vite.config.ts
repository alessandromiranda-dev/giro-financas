import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// No GitHub Pages o site fica em https://<usuario>.github.io/giro-financas/
// O workflow de deploy define BASE_PATH; localmente usamos a raiz.
const base = process.env.BASE_PATH ?? '/';

// Versão mostrada em Ajustes → Sobre: número do package.json + commit do build (no GitHub Actions).
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const commit = process.env.GITHUB_SHA?.slice(0, 7);
const versao = commit ? `${version} (${commit})` : version;

export default defineConfig({
  base,
  define: { __VERSAO__: JSON.stringify(versao) },
  build: {
    rollupOptions: {
      // auth-microsoft.html: janela de retorno do login da Microsoft (OneDrive)
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        'auth-microsoft': fileURLToPath(new URL('./auth-microsoft.html', import.meta.url)),
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      // No app Android (Capacitor) os arquivos já vêm dentro do app: sem service worker.
      disable: process.env.CAPACITOR === '1',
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
        // a volta do login da Microsoft precisa chegar à página dela, não ao app
        navigateFallbackDenylist: [/\/auth-microsoft\.html/],
      },
    }),
  ],
  test: { environment: 'node' },
} as any);
