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
  },
};

export default config;
