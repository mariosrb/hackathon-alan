// Où tourne l'app : dans l'app iOS (Capacitor), sur un navigateur de téléphone, ou sur ordinateur.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const isNativeApp = (): boolean => !!(window as any).Capacitor?.isNativePlatform?.();

// « Bare » = plein écran sans iPhone dessiné. Le téléphone affiche déjà sa vraie barre d'état.
export const isBare = (): boolean =>
  isNativeApp() || (window.matchMedia('(pointer: coarse)').matches && Math.min(window.innerWidth, window.innerHeight) <= 500);
