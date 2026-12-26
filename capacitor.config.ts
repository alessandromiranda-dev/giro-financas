import type { CapacitorConfig } from '@capacitor/cli';

// App Android do Giro: empacota o mesmo build do site (pasta dist) num app nativo.
// Gere com `npm run build:android` (o GitHub Actions faz isso e publica o APK).
const config: CapacitorConfig = {
  appId: 'io.github.cabousb.giro',
  appName: 'Giro',
  webDir: 'dist',
  plugins: {
    // login do Google nativo (sincronização no Drive); os outros provedores ficam fora do APK
    SocialLogin: { providers: { google: true, facebook: false, apple: false, twitter: false } },
  },
};

export default config;
