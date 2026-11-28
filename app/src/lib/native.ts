// Ce qui ne marche que dans l'app iOS : retours haptiques, clavier, écran de lancement, barre d'état.
// Sur le web, chaque fonction ne fait rien : les écrans peuvent l'appeler sans se poser de question.
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Keyboard } from '@capacitor/keyboard';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isNativeApp } from './platform';

const NATIVE = isNativeApp();
const quiet = (p: Promise<unknown>) => p.catch(() => {}); // un retour haptique raté ne doit rien casser

// Petit « clic » sous le doigt : boutons. « select » : changement d'onglet. success / warning : résultats.
export const haptic = {
  tap: () => NATIVE && quiet(Haptics.impact({ style: ImpactStyle.Light })),
  select: () => NATIVE && quiet(Haptics.selectionChanged()),
  success: () => NATIVE && quiet(Haptics.notification({ type: NotificationType.Success })),
  warning: () => NATIVE && quiet(Haptics.notification({ type: NotificationType.Warning })),
};

// Texte de la barre d'état : clair sur un écran sombre (appareil photo), foncé partout ailleurs.
export const statusBar = {
  light: () => NATIVE && quiet(StatusBar.setStyle({ style: Style.Dark })),
  dark: () => NATIVE && quiet(StatusBar.setStyle({ style: Style.Light })),
};

// Appelé une fois au démarrage, après le premier affichage.
export function startNative(onKeyboard: (height: number) => void) {
  if (!NATIVE) return;
  quiet(SplashScreen.hide({ fadeOutDuration: 250 }));
  quiet(Keyboard.setAccessoryBarVisible({ isVisible: false }));
  quiet(Keyboard.addListener('keyboardWillShow', (info) => onKeyboard(info.keyboardHeight)));
  quiet(Keyboard.addListener('keyboardWillHide', () => onKeyboard(0)));
}
