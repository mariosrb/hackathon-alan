// Revenir en arrière en faisant glisser l'écran depuis le bord gauche, comme dans les apps iOS.
// L'écran suit le doigt ; relâché au-delà d'un tiers (ou lancé vite), il part et on revient en arrière.
import { useEffect, type RefObject } from 'react';
import { haptic } from '../lib/native';

const EDGE = 24; // px depuis le bord gauche pour démarrer le geste
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

export function useSwipeBack(ref: RefObject<HTMLDivElement | null>, enabled: boolean, onBack: () => void) {
  useEffect(() => {
    if (!enabled) return;
    let startX = 0, startY = 0, startT = 0, dx = 0, active = false, decided = false;
    const el = () => ref.current;
    const width = () => el()?.getBoundingClientRect().width || window.innerWidth;

    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.clientX > EDGE) return;
      startX = t.clientX; startY = t.clientY; startT = performance.now(); dx = 0; active = true; decided = false;
    };
    const move = (e: TouchEvent) => {
      if (!active) return;
      const t = e.touches[0];
      const x = t.clientX - startX, y = t.clientY - startY;
      if (!decided) {
        if (Math.abs(x) < 8 && Math.abs(y) < 8) return;
        decided = true;
        if (Math.abs(y) > Math.abs(x) || x < 0) { active = false; return; } // geste vertical : on laisse défiler
      }
      e.preventDefault();
      dx = Math.max(0, x);
      const s = el();
      if (s) { s.style.transition = 'none'; s.style.animation = 'none'; s.style.transform = `translateX(${dx}px)`; s.style.boxShadow = '-12px 0 24px -12px #1E1E3C40'; }
    };
    const up = () => {
      if (!active) return;
      active = false;
      const s = el();
      if (!s || !decided) return;
      const w = width();
      const fast = dx / Math.max(1, performance.now() - startT) > 0.5;
      if (dx > w / 3 || (fast && dx > 40)) {
        s.style.transition = `transform 0.22s ${EASE}`;
        s.style.transform = `translateX(${w}px)`;
        haptic.select();
        window.setTimeout(onBack, 200);
      } else {
        s.style.transition = `transform 0.3s ${EASE}`;
        s.style.transform = 'translateX(0)';
        window.setTimeout(() => { s.style.boxShadow = ''; }, 300);
      }
    };
    document.addEventListener('touchstart', down, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', up);
    document.addEventListener('touchcancel', up);
    return () => {
      document.removeEventListener('touchstart', down);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', up);
      document.removeEventListener('touchcancel', up);
    };
  }, [ref, enabled, onBack]);
}
