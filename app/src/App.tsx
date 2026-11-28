import { useCallback, useRef, useState } from 'react';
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

export default function App() {
  const [screen, setScreen] = useState<Screen>('today');
  const [state, setState] = useState<AppState>(initialState);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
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
    <div className="stage">
      <div className="phone">
        <div className="notch" />
        <div className="screen" key={screen + (screen === 'hub' ? state.hubTab : '')}>
          {view}
        </div>
        {toastMsg && <div className="toast">{toastMsg}</div>}
      </div>
      <div className="hint">
        <b>Alan · Mon diabète</b>
        <br />
        Prototype cliquable du hackathon. Tape sur <b>« Mon diabète »</b> pour lancer l’onboarding.
        <br />
        <br />
        <button className="tap" style={{ color: '#5B5BF0', fontWeight: 700 }} onClick={() => { history.current = []; setState(initialState); setScreen('today'); }}>
          ↺ Recommencer la démo
        </button>
      </div>
    </div>
  );
}
