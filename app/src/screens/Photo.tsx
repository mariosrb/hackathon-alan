// 10 · Photo du repas (Paper XW-1)
import { useRef, type ChangeEvent } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, ScreenRoot, StatusBar } from '../ui';
import { IMG } from '../data';

const isTouch = () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches;

export default function Photo({ nav }: ScreenProps) {
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const photo = nav.state.photoUrl ?? IMG.pasta;

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    nav.set({ photoUrl: URL.createObjectURL(file) });
    nav.go('photo-confirm');
  };

  const shoot = () => {
    if (isTouch()) camRef.current?.click();
    else nav.go('photo-confirm');
  };

  return (
    <ScreenRoot style={{ backgroundColor: '#121218' }}>
      <input ref={camRef} type="file" accept="image/*" capture="environment" onChange={onFile} style={{ display: 'none' }} />
      <input ref={galRef} type="file" accept="image/*" onChange={onFile} style={{ display: 'none' }} />
      <div style={{ backgroundImage: `url(${photo})`, backgroundPosition: '50%', backgroundSize: 'cover', inset: 0, position: 'absolute' }} />
      <div style={{ backgroundImage: 'linear-gradient(in oklab 180deg, #0A0A14B3 0%, #0A0A1400 100%)', display: 'flex', flexDirection: 'column', height: '150px', left: '0px', position: 'absolute', top: '0px', width: '100%' }}>
        <StatusBar color="#FFFFFF" time="12:31" />
        <div style={{ alignItems: 'center', display: 'flex', flexShrink: 0, height: '44px', justifyContent: 'center', position: 'relative' }}>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '20px' }}>Mon repas</div>
          <button className="tap" aria-label="Fermer" onClick={() => nav.back()} style={{ alignItems: 'center', backgroundColor: '#FFFFFF2E', borderRadius: '14px', display: 'flex', height: '40px', justifyContent: 'center', position: 'absolute', right: '15px', top: '2px', width: '40px' }}>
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
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px' }}>Cadre ton assiette, je m’occupe du reste</div>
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
            <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' }}>Galerie</div>
          </button>
          <button className="tap" aria-label="Prendre la photo" onClick={shoot} style={{ alignItems: 'center', borderColor: '#FFFFFF', borderRadius: '999px', borderStyle: 'solid', borderWidth: '4px', display: 'flex', flexShrink: 0, height: '78px', justifyContent: 'center', width: '78px' }}>
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '999px', flexShrink: 0, height: '62px', width: '62px' }} />
          </button>
          <button
            className="tap"
            onClick={() => {
              nav.toast('Dis : « des pâtes bolo » (démo)');
              nav.go('photo-confirm');
            }}
            style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', flexShrink: 0, gap: '6px', width: '64px' }}
          >
            <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF2E', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
                <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' }}>À la voix</div>
          </button>
        </div>
      </div>
    </ScreenRoot>
  );
}
