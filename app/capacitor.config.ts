// App iOS : Capacitor emballe le build web (dist/) dans une vraie app native compilée par Xcode.
// Le backend reste sur le Mac ; l'app l'appelle en Wi-Fi via VITE_API_URL (voir npm run ios).
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'fr.hackathon.mondiabete',
  appName: 'Mon diabète',
  webDir: 'dist',
  ios: {
    contentInset: 'never', // l'app dessine elle-même sa barre d'état et sa tab bar
    backgroundColor: '#FFFFFF',
    scrollEnabled: false, // la page ne bouge jamais (ni glissement de côté, ni rebond) ; les listes défilent seules
  },
  plugins: {
    // le clavier ne redimensionne pas l'app (sinon tout l'écran rétrécit) : App.tsx remonte le champ au-dessus
    Keyboard: { resize: 'none', style: 'LIGHT' },
    SplashScreen: { launchAutoHide: false, backgroundColor: '#FFFFFF', showSpinner: false },
    StatusBar: { style: 'LIGHT', overlaysWebView: true },
  },
};

export default config;
