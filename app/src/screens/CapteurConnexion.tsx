// 8 · Connexion en cours (Paper VD-1) : connecte le capteur via le backend (Libre réel, sinon démo).
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { t } from '../lib/i18n';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';
import { connect } from '../session';
import { serverUrl, setServerUrl, type ConnectOptions } from '../api';

const MIN_MS = 2200; // laisser l'animation se jouer, même quand le backend répond vite

export default function CapteurConnexion({ nav }: ScreenProps) {
  const name = nav.state.sensor === 'libre' ? 'FreeStyle Libre' : 'Dexcom';
  const { go } = nav;
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState<ConnectOptions['mode']>('auto');
  const mounted = useRef(true);
  const fired = useRef(-1);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (fired.current === attempt) return; // React StrictMode lance les effets deux fois en dev
    fired.current = attempt;
    const started = Date.now();
    setError(null);
    connect(nav, { mode })
      .then(() => window.setTimeout(() => {
        // directement dans l'app : l'écran « C'est connecté » a été retiré
        if (!mounted.current) return;
        nav.set({ onboarded: true, hubTab: 'aujourdhui' });
        go('hub');
      }, Math.max(0, MIN_MS - (Date.now() - started))))
      .catch((e: Error) => mounted.current && setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const retry = (m: ConnectOptions['mode']) => { setMode(m); setAttempt((a) => a + 1); };

  return (
    <ScreenRoot style={{ backgroundColor: undefined, backgroundImage: 'linear-gradient(in oklab 180deg, #FFFFFF 0%, #F3F2FF 100%)' }}>
      <StatusBar />
      <TopBar onClose={() => go('today')} />
      <div style={{ alignItems: 'center', display: 'flex', gap: '14px', justifyContent: 'center', paddingInline: '24px', paddingTop: '150px' }}>
        <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#FFD25A', borderRadius: '999px', borderStyle: 'solid', borderWidth: '9px', boxShadow: '#1E1E3C59 0px 14px 30px -12px', display: 'flex', flexShrink: 0, height: '92px', justifyContent: 'center', width: '92px' }}>
          <div style={{ backgroundColor: '#F2F2F6', borderColor: '#E2E3EC', borderRadius: '999px', borderStyle: 'solid', borderWidth: '2px', flexShrink: 0, height: '22px', width: '22px' }} />
        </div>
        <div style={{ alignItems: 'center', display: 'flex', gap: '7px' }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={error ? undefined : 'wave'} style={{ '--i': i, backgroundColor: error ? '#D9DAE6' : '#5B5BF0', borderRadius: '999px', flexShrink: 0, height: '8px', width: '8px' } as CSSProperties} />
          ))}
        </div>
        <div style={{ backgroundColor: '#2B2B3A', borderRadius: '18px', boxShadow: '#1E1E3C73 0px 14px 30px -12px', display: 'flex', flexShrink: 0, height: '118px', padding: '5px', width: '66px' }}>
          <div style={{ alignItems: 'center', backgroundImage: 'linear-gradient(in oklab 180deg, #FBE3CC 0%, #FFFFFF 60%)', borderRadius: '13px', display: 'flex', flexBasis: '0%', flexGrow: 1, justifyContent: 'center' }}>
            <Img src={IMG.moAvatar} w={34} h={34} />
          </div>
        </div>
      </div>
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '10px', paddingInline: '30px', paddingTop: '64px' }}>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '25px', fontWeight: 700, lineHeight: '31px', textAlign: 'center' }}>
          {error ? t('Je n’arrive pas à me connecter', 'I can’t connect') : t('Je récupère tes données…', 'Getting your data…')}
        </div>
        <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '16px', lineHeight: '23px', textAlign: 'center' }}>
          {error ?? t(`Connexion à ton ${name}. Garde ton téléphone près de toi.`, `Connecting to your ${name}. Keep your phone close.`)}
        </div>
        {!error && (
          <div style={{ backgroundColor: '#E6E6F4', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '6px', marginTop: '14px', width: '200px' }}>
            <div className="fill" style={{ backgroundColor: '#5B5BF0', borderRadius: '999px', flexShrink: 0, height: '6px', width: '200px' }} />
          </div>
        )}
      </div>
      {error && (
        <div style={{ bottom: '34px', display: 'flex', flexDirection: 'column', gap: '10px', left: '22px', position: 'absolute', width: '346px' }}>
          <PrimaryButton onClick={() => retry('auto')}>{t('Réessayer', 'Try again')}</PrimaryButton>
          <button className="tap" onClick={() => retry('demo')} style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '16px', fontWeight: 600, textAlign: 'center', height: '44px' }}>
            {t('Continuer avec des données de démo', 'Continue with demo data')}
          </button>
          <button
            className="tap"
            onClick={() => {
              const url = window.prompt(t('Adresse du serveur (le Mac qui fait tourner le backend)', 'Server address (the Mac running the backend)'), serverUrl());
              if (url !== null) { setServerUrl(url.trim() || null); retry('auto'); }
            }}
            style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '13px', textAlign: 'center' }}
          >
            {t('Serveur', 'Server')} : {serverUrl()} · {t('changer', 'change')}
          </button>
        </div>
      )}
    </ScreenRoot>
  );
}
