// Français / anglais. Chaque texte de l'app s'écrit `t('français', 'english')`, à l'endroit où il s'affiche
// (dans le composant, jamais dans une constante calculée une seule fois au chargement). La langue est
// retenue sur le téléphone et envoyée au backend (en-tête Accept-Language) pour ses textes à lui.
import { useSyncExternalStore } from 'react';

export type Lang = 'fr' | 'en';
const KEY = 'glyco.lang';

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch {
    // stockage indisponible
  }
  return 'en'; // anglais par défaut (onboarding compris) ; le drapeau en haut à droite passe en français
}

// Bascule une fois vers l'anglais par défaut, même si un ancien réglage « fr » avait été retenu avant ce choix
const DEFAULT_KEY = 'glyco.lang.default';
try {
  if (localStorage.getItem(DEFAULT_KEY) !== 'en') { localStorage.removeItem(KEY); localStorage.setItem(DEFAULT_KEY, 'en'); }
} catch {
  // rien
}

let current: Lang = initial();
const listeners = new Set<() => void>();
if (typeof document !== 'undefined') document.documentElement.lang = current;

export const lang = (): Lang => current;
export const t = (fr: string, en: string): string => (current === 'en' ? en : fr);

export function setLang(next: Lang) {
  if (next === current) return;
  current = next;
  try { localStorage.setItem(KEY, next); } catch { /* rien */ }
  document.documentElement.lang = next;
  listeners.forEach((f) => f());
}

// Pour qu'un composant se redessine quand la langue change
export function useLang(): Lang {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => current);
}
