import plugin from 'tailwindcss/plugin';
import paleta from 'tailwindcss/colors';

/*
 * Modo escuro por variáveis CSS.
 * Cinzas (slate) e as cores de destaque viram variáveis. No modo escuro:
 * - slate inverte: fundo escuro, texto claro;
 * - nas cores de destaque, os tons 50–200 (fundos suaves) viram tons escuros
 *   e os tons 700–900 (textos) viram tons claros; 300–600 continuam iguais.
 * Assim as telas não precisam de uma classe `dark:` em cada elemento.
 */

const FUNDO_ESCURO = '#0b1120';
const SUPERFICIE_ESCURA = '#131c2e';
const DESTAQUES = ['emerald', 'red', 'rose', 'sky', 'amber'];
const TONS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];

const SLATE_ESCURO = {
  50: FUNDO_ESCURO, 100: '#1a2333', 200: '#273244', 300: '#3b4659', 400: '#6b7a90', 500: '#8a98ad',
  600: '#a9b5c6', 700: '#cbd5e1', 800: '#e2e8f0', 900: '#f1f5f9', 950: '#f8fafc',
};

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const canais = (hex) => rgb(hex).join(' ');
/** Mistura a cor com o fundo escuro (peso = quanto da cor fica). */
const misturar = (hex, peso) => {
  const a = rgb(hex);
  const b = rgb(SUPERFICIE_ESCURA);
  return a.map((v, i) => Math.round(v * peso + b[i] * (1 - peso))).join(' ');
};

const escuroDe = (cor) => {
  const c = paleta[cor];
  return {
    50: misturar(c[500], 0.1), 100: misturar(c[500], 0.18), 200: misturar(c[500], 0.3),
    300: canais(c[300]), 400: canais(c[400]), 500: canais(c[500]), 600: canais(c[600]),
    700: canais(c[300]), 800: canais(c[200]), 900: canais(c[100]), 950: canais(c[50]),
  };
};

const variaveis = (escuro) => {
  const v = { '--superficie': escuro ? canais(SUPERFICIE_ESCURA) : '255 255 255' };
  for (const t of TONS) v[`--c-slate-${t}`] = escuro ? canais(SLATE_ESCURO[t]) : canais(paleta.slate[t]);
  for (const cor of DESTAQUES) {
    const e = escuroDe(cor);
    for (const t of TONS) v[`--c-${cor}-${t}`] = escuro ? e[t] : canais(paleta[cor][t]);
  }
  return v;
};

const comVariaveis = (cor) => Object.fromEntries(TONS.map((t) => [t, `rgb(var(--c-${cor}-${t}) / <alpha-value>)`]));

/** @type {import('tailwindcss').Config} */
export default {
  // os testes ficam de fora: textos de exemplo como "[-3:BRT]" (fuso no OFX) virariam CSS inválido
  content: ['./index.html', './src/**/*.{ts,tsx}', '!./src/**/*.test.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        superficie: 'rgb(var(--superficie) / <alpha-value>)',
        slate: comVariaveis('slate'),
        ...Object.fromEntries(DESTAQUES.map((c) => [c, comVariaveis(c)])),
      },
      keyframes: {
        subir: { from: { transform: 'translateY(24px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        surgir: { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        subir: 'subir 180ms ease-out',
        surgir: 'surgir 150ms ease-out',
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({
        ':root': variaveis(false),
        '.dark': { ...variaveis(true), colorScheme: 'dark' },
      });
    }),
  ],
};
