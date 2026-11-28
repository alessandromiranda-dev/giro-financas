/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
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
  plugins: [],
};
