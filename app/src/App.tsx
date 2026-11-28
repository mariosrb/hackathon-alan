import { useCallback, useEffect, useRef, useState } from 'react';
import { isBare } from './lib/platform';

// Taille de l'écran de l'iPhone (celle des maquettes) + l'épaisseur du cadre.
const PHONE_W = 390;
const PHONE_H = 844;
const BEZEL = 12;

// Sur ordinateur, l'app s'affiche dans un iPhone dessiné (réduit si la fenêtre est petite). Dans l'app iOS
// (Capacitor) ou sur un téléphone, elle prend tout l'écran : l'écran 390×844 des maquettes est mis à
// l'échelle de l'appareil, sans cadre.

function usePhoneScale(bare: boolean) {
  const compute = () => {
    const w = document.documentElement.clientWidth || window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    if (bare) return Math.min(w / PHONE_W, h / PHONE_H);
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
import CapteurOk from './screens/CapteurOk';
import Photo from './screens/Photo';
import PhotoConfirm from './screens/PhotoConfirm';
import PhotoResultat from './screens/PhotoResultat';
import Hub from './screens/Hub';
import BackendPanel from './components/BackendPanel';

export default function App() {
  const [screen, setScreen] = useState<Screen>('today');
  const [state, setState] = useState<AppState>(initialState);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [bare] = useState(isBare);
  const scale = usePhoneScale(bare);
  const history = useRef<Screen[]>([]);
  const toastTimer = useRef<number | undefined>(undefined);

  const go = useCallback((s: Screen) => {
    setScreen((cur) => {
      history.current.push(cur);
      return s;
    });
  }, []);
  const back = useCallback(() => {
    const prev = history.current.pop();
    setScreen(prev ?? 'today');
  }, []);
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
      case 'capteur-ok': return <CapteurOk nav={nav} />;
      case 'photo': return <Photo nav={nav} />;
      case 'photo-confirm': return <PhotoConfirm nav={nav} />;
      case 'photo-resultat': return <PhotoResultat nav={nav} />;
      case 'hub': return <Hub nav={nav} />;
    }
  })();

  return (
    <div className={bare ? 'stage bare' : 'stage'}>
      <div className="phone-slot" style={bare ? { width: PHONE_W * scale, height: PHONE_H * scale } : { width: (PHONE_W + BEZEL * 2) * scale, height: (PHONE_H + BEZEL * 2) * scale }}>
        <div className={bare ? 'phone bare' : 'phone'} style={{ transform: `scale(${scale})`, left: bare ? 0 : BEZEL * scale, top: bare ? 0 : BEZEL * scale }}>
          {!bare && <div className="notch" />}
          <div className="screen" key={screen + (screen === 'hub' ? state.hubTab : '')}>
            {view}
          </div>
          {toastMsg && <div className="toast">{toastMsg}</div>}
        </div>
      </div>
      {!bare && <div className="hint">
        <b>Alan · Mon diabète</b>
        <br />
        Prototype cliquable du hackathon. Tape sur <b>« Mon diabète »</b> pour lancer l’onboarding.
        <br />
        <br />
        <button className="tap" style={{ color: '#5B5BF0', fontWeight: 700 }} onClick={() => { history.current = []; setState(initialState); setScreen('today'); }}>
          ↺ Recommencer la démo
        </button>
        <BackendPanel nav={nav} />
      </div>}
    </div>
  );
}
