// Scanner un produit : la caméra lit le code-barres toute seule, puis on montre ce que le produit fait à la
// glycémie (écran « produit »). On peut aussi taper le code à la main.
import { useEffect, useRef, useState } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, ScreenRoot, StatusBar } from '../ui';
import { IMG } from '../data';
import { ApiError, products } from '../api';
import { useCamera } from '../hooks/useCamera';
import { scanVideoFrame } from '../lib/barcode';
import { haptic, statusBar } from '../lib/native';
import { t } from '../lib/i18n';

export default function Scan({ nav }: ScreenProps) {
  const camera = useCamera();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; notFound: boolean } | null>(null);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const paused = useRef(false); // pas de lecture pendant une recherche, une erreur ou la saisie
  paused.current = busy || !!error || typing;

  useEffect(() => {
    statusBar.light();
    return () => { statusBar.dark(); };
  }, []);

  const lookup = async (barcode: string) => {
    setBusy(true);
    try {
      const glucose = nav.state.status?.forecast?.current?.glucose_mgdl;
      const product = await products.scan(barcode, { glucose_mgdl: glucose ?? undefined });
      haptic.success();
      nav.set({ product });
      nav.go('produit');
    } catch (e) {
      haptic.warning();
      setError({ message: (e as Error).message, notFound: e instanceof ApiError && e.status === 404 });
    } finally {
      setBusy(false);
    }
  };

  // Lecture en continu de la caméra, quelques images par seconde
  useEffect(() => {
    if (camera.state !== 'live') return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const video = camera.videoRef.current;
      if (!paused.current && video) {
        try {
          const found = await scanVideoFrame(video);
          if (found && !stop && !paused.current) { setCode(found); await lookup(found); }
        } catch {
          // image illisible : on réessaie à l'image suivante
        }
      }
      if (!stop) window.setTimeout(tick, 180);
    };
    tick();
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera.state]);

  const noCamera = camera.state === 'denied' || camera.state === 'unavailable';

  return (
    <ScreenRoot style={{ backgroundColor: '#121218' }}>
      <video ref={camera.videoRef} playsInline muted autoPlay style={{ height: '100%', inset: 0, objectFit: 'cover', position: 'absolute', width: '100%' }} />
      {/* voile sombre autour de la zone de visée */}
      <div style={{ boxShadow: '0 0 0 2000px #0A0A148C', borderRadius: '24px', height: '190px', left: '35px', position: 'absolute', top: '300px', width: '320px' }} />
      <svg className="pop" width="320" height="190" viewBox="0 0 320 190" style={{ left: '35px', position: 'absolute', top: '300px' }}>
        <path d="M4 44V24a20 20 0 0 1 20-20h20M276 4h20a20 20 0 0 1 20 20v20M316 146v20a20 20 0 0 1-20 20h-20M44 186H24a20 20 0 0 1-20-20v-20" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" />
      </svg>
      {!busy && !error && !noCamera && <div className="scan-line" style={{ backgroundColor: '#5B5BF0', borderRadius: '2px', boxShadow: '0 0 12px #5B5BF0', height: '3px', left: '55px', position: 'absolute', top: '393px', width: '280px' }} />}

      <div style={{ display: 'flex', flexDirection: 'column', left: 0, position: 'absolute', top: 0, width: '100%' }}>
        <StatusBar color="#FFFFFF" />
        <div style={{ alignItems: 'center', display: 'flex', height: '44px', justifyContent: 'center', position: 'relative' }}>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '16px', fontWeight: 600 }}>{t('Scanner un produit', 'Scan a product')}</div>
          <button className="tap" aria-label={t('Fermer', 'Close')} onClick={() => nav.back()} style={{ alignItems: 'center', backgroundColor: '#FFFFFF2E', borderRadius: '14px', display: 'flex', height: '40px', justifyContent: 'center', position: 'absolute', right: '15px', top: '2px', width: '40px' }}>
            <svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>

      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '14px', left: 0, position: 'absolute', top: '515px', width: '100%' }}>
        <div className="rise" style={{ alignItems: 'center', backgroundColor: '#FFFFFFF2', borderRadius: '999px', display: 'flex', gap: '10px', padding: '8px 16px 8px 8px' }}>
          <Img src={IMG.moAvatar} w={34} h={34} />
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 600 }}>
            {busy ? t('Je regarde ce produit…', 'I’m looking at this product…') : noCamera ? t('Pas de caméra ici : tape le code', 'No camera here: type the code') : t('Vise le code-barres, je le lis tout seul', 'Aim at the barcode, I’ll read it myself')}
          </div>
        </div>
        {code && busy && <div style={{ color: '#FFFFFFB3', fontFamily: FONT, fontSize: '13px' }}>{t('Code', 'Code')} {code}</div>}
      </div>

      <div style={{ bottom: '44px', display: 'flex', justifyContent: 'center', left: 0, position: 'absolute', width: '100%' }}>
        <button className="tap" onClick={() => setTyping(true)} style={{ backgroundColor: '#FFFFFF2E', borderRadius: '999px', color: '#FFFFFF', fontFamily: FONT, fontSize: '15px', fontWeight: 600, padding: '12px 20px' }}>
          ⌨︎  {t('Taper le code', 'Type the code')}
        </button>
      </div>

      {(typing || error) && (
        <div style={{ inset: 0, position: 'absolute', zIndex: 20 }}>
          <div className="fade-in" onClick={() => { setTyping(false); setError(null); }} style={{ backgroundColor: '#0A0A1466', inset: 0, position: 'absolute' }} />
          <div className="sheet-up" style={{ backgroundColor: '#FFFFFF', borderRadius: '28px 28px 0 0', bottom: 0, display: 'flex', flexDirection: 'column', gap: '14px', left: 0, padding: '22px 22px 40px', position: 'absolute', right: 0 }}>
            {error ? (
              <>
                <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', fontWeight: 800 }}>{error.notFound ? t('Produit inconnu', 'Unknown product') : t('Ça n’a pas marché', 'That didn’t work')}</div>
                <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '15px', lineHeight: '21px' }}>{error.message}</div>
                {error.notFound && (
                  <SheetButton primary onClick={() => { nav.set({ photoUrl: undefined, draft: undefined }); nav.go('photo'); }}>{t('Le prendre en photo', 'Take a photo of it')}</SheetButton>
                )}
                <SheetButton primary={!error.notFound} onClick={() => { setError(null); setCode(''); }}>{t('Scanner un autre produit', 'Scan another product')}</SheetButton>
              </>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); const c = code.replace(/\D/g, ''); if (c.length >= 8) { setTyping(false); lookup(c); } }} style={{ display: 'flex', flexDirection: 'column', gap: '14px', margin: 0 }}>
                <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', fontWeight: 800 }}>{t('Taper le code-barres', 'Type the barcode')}</div>
                <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '14px' }}>{t('Les chiffres sous les barres (8 à 13).', 'The digits under the bars (8 to 13).')}</div>
                <input
                  autoFocus
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                  placeholder="3017620422003"
                  aria-label={t('Code-barres', 'Barcode')}
                  style={{ border: '1.5px solid #D9DAE6', borderRadius: '16px', color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', letterSpacing: '0.08em', outline: 'none', padding: '14px 16px' }}
                />
                <SheetButton primary disabled={code.replace(/\D/g, '').length < 8} type="submit">{t('Voir le produit', 'See the product')}</SheetButton>
              </form>
            )}
          </div>
        </div>
      )}
    </ScreenRoot>
  );
}

function SheetButton({ children, primary, onClick, disabled, type = 'button' }: { children: string; primary?: boolean; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit' }) {
  return (
    <button
      className="tap"
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{
        backgroundColor: primary ? '#5B5BF0' : '#F1F1FE', borderRadius: '18px', color: primary ? '#FFFFFF' : '#5B5BF0', fontFamily: FONT, fontSize: '17px', fontWeight: 600,
        height: '54px', opacity: disabled ? 0.4 : 1, textAlign: 'center',
      }}
    >
      {children}
    </button>
  );
}
