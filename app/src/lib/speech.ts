// Dictée en français : reconnaissance vocale du navigateur quand elle existe (Chrome, Safari en HTTPS),
// sinon une simple boîte de saisie. Renvoie le texte, ou null si la personne annule.
import { lang } from './i18n';

export function dictate(question: string, onListening?: (on: boolean) => void): Promise<string | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
  const typed = () => {
    const t = window.prompt(question);
    return t && t.trim() ? t.trim() : null;
  };
  if (!SR) return Promise.resolve(typed());
  return new Promise((resolve) => {
    let done = false;
    const finish = (text: string | null) => {
      if (done) return;
      done = true;
      onListening?.(false);
      resolve(text);
    };
    try {
      const rec = new SR();
      rec.lang = lang() === 'en' ? 'en-US' : 'fr-FR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (e: any) => finish((e.results?.[0]?.[0]?.transcript ?? '').trim() || null);
      rec.onerror = () => finish(typed()); // micro refusé, pas de réseau… : on demande de l'écrire
      rec.onend = () => finish(null);
      onListening?.(true);
      rec.start();
    } catch {
      finish(typed());
    }
  });
}
