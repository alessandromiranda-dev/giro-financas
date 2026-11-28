import type { CapacitorConfig } from '@capacitor/cli';

// App Android do Giro: empacota o mesmo build do site (pasta dist) num app nativo.
// Gere com `npm run build:android` (o GitHub Actions faz isso e publica o APK).
const config: CapacitorConfig = {
  appId: 'io.github.cabousb.giro',
  appName: 'Giro',
  webDir: 'dist',
};

export default config;
