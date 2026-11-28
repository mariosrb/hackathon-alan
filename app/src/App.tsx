import { useCallback, useEffect, useRef, useState } from 'react';
import { isBare } from './lib/platform';
import { t, useLang } from './lib/i18n';
import { haptic, startNative } from './lib/native';
import { useSwipeBack } from './hooks/useSwipeBack';

// Taille de l'écran de l'iPhone (celle des maquettes) + l'épaisseur du cadre.
const PHONE_W = 390;
const PHONE_H = 844;
const BEZEL = 12;
// Presenter panel (data source switch, restart) is hidden; add ?panneau to the URL to show it
const SHOW_PANEL = new URLSearchParams(window.location.search).has('panneau');

// Sur ordinateur, l'app s'affiche dans un iPhone dessiné (réduit si la fenêtre est petite). Dans l'app iOS
// (Capacitor) ou sur un téléphone, elle prend tout l'écran : l'écran 390×844 des maquettes est mis à
// l'échelle de l'appareil, sans cadre.

function usePhoneScale(bare: boolean) {
  const compute = () => {
    const w = document.documentElement.clientWidth || window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    // arrondi vers le bas : un écran plus large que l'iPhone d'un dixième de pixel suffit à le faire glisser de côté
    if (bare) return Math.floor(Math.min(w / PHONE_W, h / PHONE_H) * 1000) / 1000;
    return Math.min(1, (h - 32) / (PHONE_H + BEZEL * 2), (w - 32) / (PHONE_W + BEZEL * 2));
  };
  const [scale, setScale] = useState(compute);
  useEffect(() => {
    const onResize = () => setScale(compute());
    // Plusieurs sources, pour suivre aussi les changements de taille des DevTools (vue mobile).
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize);
    ro.observe(document.documentElement);
    onResize();
    // Filet de sécurité : certains modes (vue mobile des DevTools) ne préviennent pas toujours du redimensionnement.
    const poll = window.setInterval(onResize, 400);
    return () => {
      window.clearInterval(poll);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, []);
  return scale;
}
import { initialState, type AppState, type Nav, type Screen } from './store';
import Today from './screens/Today';
import Depuis from './screens/Depuis';
import MoHello from './screens/MoHello';
import Question from './screens/Question';
import CapteurChoix from './screens/CapteurChoix';
import CapteurConnexion from './screens/CapteurConnexion';
import Photo from './screens/Photo';
import PhotoConfirm from './screens/PhotoConfirm';
import PhotoResultat from './screens/PhotoResultat';
import Hub from './screens/Hub';
import Medecin from './screens/Medecin';
import Scan from './screens/Scan';
import Produit from './screens/Produit';
import Courbe from './screens/Courbe';
import BackendPanel from './components/BackendPanel';
import { LangSwitch } from './ui';

export default function App() {
  const [screen, setScreen] = useState<Screen>('today');
  const lang = useLang(); // changer de langue redessine l'écran (et recharge les textes du backend)
  const [state, setState] = useState<AppState>(initialState);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [bare] = useState(isBare);
  const scale = usePhoneScale(bare);
  const history = useRef<Screen[]>([]);
  const toastTimer = useRef<number | undefined>(undefined);
  const [motion, setMotion] = useState<'push' | 'back'>('push'); // sens de l'animation d'arrivée de l'écran
  const [keyboard, setKeyboard] = useState(0); // décalage vers le haut quand le clavier cache le champ
  const screenRef = useRef<HTMLDivElement>(null);

  const go = useCallback((s: Screen) => {
    setMotion('push');
    setScreen((cur) => {
      history.current.push(cur);
      return s;
    });
  }, []);
  const back = useCallback(() => {
    setMotion('back');
    const prev = history.current.pop();
    setScreen(prev ?? 'today');
  }, []);

  // App iOS : cacher l'écran de lancement, suivre le clavier. Le champ actif doit rester visible au-dessus.
  useEffect(() => {
    startNative((height) => {
      if (!height) return setKeyboard(0);
      const field = document.activeElement?.getBoundingClientRect();
      const visibleBottom = window.innerHeight - height;
      setKeyboard(field && field.bottom > visibleBottom - 12 ? field.bottom - visibleBottom + 16 : 0);
    });
  }, []);

  // Petit retour haptique sous le doigt, sur tous les boutons (app iOS seulement)
  useEffect(() => {
    const onClick = (e: MouseEvent) => (e.target as Element | null)?.closest?.('button:not([disabled])') && haptic.tap();
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // Glisser depuis le bord gauche pour revenir, comme dans les apps iOS
  useSwipeBack(screenRef, bare && screen !== 'today', back);
  const set: Nav['set'] = useCallback((patch) => {
    setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
  }, []);
  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const nav: Nav = { go, back, state, set, toast };

  const view = (() => {
    switch (screen) {
      case 'today': return <Today nav={nav} />;
      case 'depuis': return <Depuis nav={nav} />;
      case 'mo-hello': return <MoHello nav={nav} />;
      case 'q-pese': return <Question nav={nav} q="pese" step={1} next="q-repas" />;
      case 'q-repas': return <Question nav={nav} q="repas" step={2} next="q-quotidien" />;
      case 'q-quotidien': return <Question nav={nav} q="quotidien" step={3} next="q-capteur" />;
      case 'q-capteur': return <Question nav={nav} q="capteur" step={4} next="capteur-choix" />;
      case 'capteur-choix': return <CapteurChoix nav={nav} />;
      case 'capteur-connexion': return <CapteurConnexion nav={nav} />;
      case 'photo': return <Photo nav={nav} />;
      case 'photo-confirm': return <PhotoConfirm nav={nav} />;
      case 'photo-resultat': return <PhotoResultat nav={nav} />;
      case 'hub': return <Hub nav={nav} />;
      case 'medecin': return <Medecin nav={nav} />;
      case 'scan': return <Scan nav={nav} />;
      case 'produit': return <Produit nav={nav} />;
      case 'courbe': return <Courbe nav={nav} />;
    }
  })();

  return (
    <div className={bare ? 'stage bare' : 'stage'}>
      <div className="phone-slot" style={bare ? { width: PHONE_W * scale, height: PHONE_H * scale } : { width: (PHONE_W + BEZEL * 2) * scale, height: (PHONE_H + BEZEL * 2) * scale }}>
        <div
          className={bare ? 'phone bare' : 'phone'}
          style={{ transform: `translateY(${-keyboard}px) scale(${scale})`, transition: 'transform 0.25s cubic-bezier(0.32, 0.72, 0, 1)', left: bare ? 0 : BEZEL * scale, top: bare ? 0 : BEZEL * scale }}
        >
          {!bare && <div className="notch" />}
          <div className="swipe-under" />
          <div ref={screenRef} className={motion === 'back' ? 'screen back-in' : 'screen'} key={`${screen}-${lang}`}>
            {view}
          </div>
          {toastMsg && <div className="toast">{toastMsg}</div>}
        </div>
      </div>
      {!bare && SHOW_PANEL && <div className="hint">
        <b>{t('Alan · Mon diabète', 'Alan · My diabetes')}</b>
        <br />
        {t('Prototype cliquable du hackathon. Tape sur ', 'Clickable hackathon prototype. Tap ')}<b>{t('« Mon diabète »', '“My diabetes”')}</b>{t(' pour lancer l’onboarding.', ' to start the onboarding.')}
        <br />
        <br />
        <LangSwitch style={{ backgroundColor: '#ECEBF6', marginBottom: '10px', width: 'fit-content' }} />
        <button className="tap" style={{ color: '#5B5BF0', fontWeight: 700 }} onClick={() => { history.current = []; setState(initialState); setScreen('today'); }}>
          {t('↺ Recommencer la démo', '↺ Restart the demo')}
        </button>
        <BackendPanel nav={nav} />
      </div>}
    </div>
  );
}
