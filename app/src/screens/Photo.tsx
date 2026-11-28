// 10 · Photo du repas (Paper XW-1)
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, ScreenRoot, StatusBar } from '../ui';
import { IMG } from '../data';
import { meals, type MealDraft } from '../api';
import { dictate } from '../lib/speech';
import { useCamera } from '../hooks/useCamera';
import { haptic, statusBar } from '../lib/native';
import { t } from '../lib/i18n';

const isTouch = () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches;

export default function Photo({ nav }: ScreenProps) {
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const camera = useCamera();
  const [frozen, setFrozen] = useState<string | null>(null); // la photo prise, affichée pendant l'analyse
  const [busy, setBusy] = useState<string | null>(null);

  // écran sombre : texte de la barre d'état en blanc le temps de la photo
  useEffect(() => {
    statusBar.light();
    return () => { statusBar.dark(); };
  }, []);

  const open = async (work: Promise<MealDraft>, label: string, photoUrl?: string) => {
    setBusy(label);
    try {
      const draft = await work;
      haptic.success();
      nav.set({ draft, photoUrl });
      nav.go('photo-confirm');
    } catch (e) {
      nav.toast((e as Error).message);
      setFrozen(null);
    } finally {
      setBusy(null);
    }
  };

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // pouvoir reprendre la même photo
    if (!file) return;
    analyze(file, file.name || 'repas.jpg');
  };

  const analyze = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    setFrozen(url);
    open(meals.analyzePhoto(blob, name), t('Mo regarde ton assiette…', 'Mo is looking at your plate…'), url);
  };

  // Caméra en direct : on prend l'image du flux. Sinon : l'appareil photo d'iOS, ou la galerie sur ordinateur.
  const shoot = async () => {
    const blob = await camera.capture();
    if (blob) analyze(blob, 'repas.jpg');
    else (isTouch() ? camRef : galRef).current?.click();
  };

  const voice = async () => {
    const text = await dictate(t('Dis-moi ce que tu manges (ex. « des pâtes bolo et un yaourt »)', 'Tell me what you’re eating (e.g. “pasta bolognese and a yogurt”)'));
    if (text) open(meals.describe(text), `« ${text} »`, undefined);
  };

  return (
    <ScreenRoot style={{ backgroundColor: '#121218' }}>
      <input ref={camRef} type="file" accept="image/*" capture="environment" onChange={onFile} style={{ display: 'none' }} />
      <input ref={galRef} type="file" accept="image/*" onChange={onFile} style={{ display: 'none' }} />
      <video ref={camera.videoRef} playsInline muted autoPlay style={{ height: '100%', inset: 0, objectFit: 'cover', position: 'absolute', width: '100%' }} />
      {frozen && <div style={{ backgroundImage: `url(${frozen})`, backgroundPosition: '50%', backgroundSize: 'cover', inset: 0, position: 'absolute' }} />}
      {(camera.state === 'denied' || camera.state === 'unavailable') && !frozen && (
        <div style={{ alignItems: 'center', display: 'flex', inset: 0, justifyContent: 'center', padding: '0 50px', position: 'absolute' }}>
          <div style={{ color: '#FFFFFFB3', fontFamily: FONT, fontSize: '15px', lineHeight: '21px', textAlign: 'center' }}>
            {camera.state === 'denied'
              ? t('Autorise l’appareil photo dans les Réglages pour viser ton assiette ici. En attendant, le bouton prend la photo quand même.', 'Allow the camera in Settings to frame your plate here. Meanwhile, the button still takes the photo.')
              : t('Pas d’appareil photo ici. Touche le bouton pour choisir une photo de ton repas.', 'No camera here. Tap the button to pick a photo of your meal.')}
          </div>
        </div>
      )}
      <div style={{ backgroundImage: 'linear-gradient(in oklab 180deg, #0A0A14B3 0%, #0A0A1400 100%)', display: 'flex', flexDirection: 'column', height: '150px', left: '0px', position: 'absolute', top: '0px', width: '100%' }}>
        <StatusBar color="#FFFFFF" time="12:31" />
        <div style={{ alignItems: 'center', display: 'flex', flexShrink: 0, height: '44px', justifyContent: 'center', position: 'relative' }}>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '20px' }}>{t('Mon repas', 'My meal')}</div>
          <button className="tap" aria-label={t('Fermer', 'Close')} onClick={() => nav.back()} style={{ alignItems: 'center', backgroundColor: '#FFFFFF2E', borderRadius: '14px', display: 'flex', height: '40px', justifyContent: 'center', position: 'absolute', right: '15px', top: '2px', width: '40px' }}>
            <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: 'inline-block', flexShrink: 0 }}>
              <path d="M2 2l10 10M12 2L2 12" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      <svg className="pop" width="320" height="320" viewBox="0 0 320 320" style={{ position: 'absolute', left: '35px', top: '200px', display: 'inline-block' }}>
        <path d="M4 52V22a18 18 0 0 1 18-18h30M268 4h30a18 18 0 0 1 18 18v30M316 268v30a18 18 0 0 1-18 18h-30M52 316H22a18 18 0 0 1-18-18v-30" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <div style={{ alignItems: 'center', backgroundImage: 'linear-gradient(in oklab 180deg, #0A0A1400 0%, #0A0A14D9 45%)', bottom: '0px', display: 'flex', flexDirection: 'column', gap: '22px', height: '300px', justifyContent: 'end', left: '0px', paddingBottom: '40px', position: 'absolute', width: '100%' }}>
        <div className="rise" style={{ alignItems: 'center', backgroundColor: '#FFFFFFF2', borderRadius: '999px', display: 'flex', gap: '10px', paddingBlock: '8px', paddingLeft: '8px', paddingRight: '16px' }}>
          <Img src={IMG.moAvatar} w={34} h={34} />
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px' }}>{t('Cadre ton assiette, je m’occupe du reste', 'Frame your plate, I’ll handle the rest')}</div>
        </div>
        <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between', width: '300px' }}>
          <button className="tap" onClick={() => galRef.current?.click()} style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', flexShrink: 0, gap: '6px', width: '64px' }}>
            <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF2E', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
                <rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="9" cy="10" r="2" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M21 16l-5-5-9 9" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' }}>{t('Galerie', 'Gallery')}</div>
          </button>
          <button className="tap" aria-label={t('Prendre la photo', 'Take the photo')} onClick={shoot} style={{ alignItems: 'center', borderColor: '#FFFFFF', borderRadius: '999px', borderStyle: 'solid', borderWidth: '4px', display: 'flex', flexShrink: 0, height: '78px', justifyContent: 'center', width: '78px' }}>
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '999px', flexShrink: 0, height: '62px', width: '62px' }} />
          </button>
          <button
            className="tap"
            onClick={voice}
            style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', flexShrink: 0, gap: '6px', width: '64px' }}
          >
            <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF2E', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
                <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' }}>{t('À la voix', 'By voice')}</div>
          </button>
        </div>
      </div>
      {busy && (
        <div style={{ alignItems: 'center', backgroundColor: '#0A0A14B3', display: 'flex', flexDirection: 'column', gap: '18px', inset: 0, justifyContent: 'center', position: 'absolute', zIndex: 10 }}>
          <Img className="pop" src={IMG.moAvatar} w={72} h={72} />
          <div style={{ alignItems: 'center', display: 'flex', gap: '7px' }}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="wave" style={{ ['--i' as string]: i, backgroundColor: '#FFFFFF', borderRadius: '999px', height: '8px', width: '8px' }} />
            ))}
          </div>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '17px', fontWeight: 600, lineHeight: '22px', maxWidth: '280px', textAlign: 'center' }}>{busy}</div>
          <div style={{ color: '#FFFFFFB3', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>{t('Ça prend une dizaine de secondes', 'This takes about ten seconds')}</div>
        </div>
      )}
    </ScreenRoot>
  );
}
