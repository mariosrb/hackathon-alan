// 13 · Mon diabète · Aujourd'hui
import { useState } from 'react';
import type { Nav } from '../../store';
import { Chevron, FONT, Img } from '../../ui';
import { IMG, LIVE } from '../../data';

type NowState = 'open' | 'going' | 'hidden';

export default function Aujourdhui({ nav }: { nav: Nav }) {
  const [now, setNow] = useState<NowState>('open');

  return (
    <>
      {/* Courbe en direct */}
      <div
        className="rise"
        style={{
          backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '24px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column',
          gap: '10px', marginLeft: '15px', marginRight: '15px', marginTop: '14px', padding: '16px', ['--i' as string]: 0,
        }}
      >
        <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ alignItems: 'baseline', display: 'flex', gap: '6px' }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '40px', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: '48px' }}>{LIVE.value}</div>
            <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>mg/dL</div>
          </div>
          <div style={{ alignItems: 'center', backgroundColor: '#FFF1E6', borderRadius: '999px', display: 'flex', gap: '6px', paddingBlock: '6px', paddingInline: '12px' }}>
            <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: 'inline-block', flexShrink: 0 }}>
              <path d="M3 10l7-7M5 3h5v5" fill="none" stroke="#C2621F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div style={{ color: '#C2621F', fontFamily: FONT, fontSize: '14px', fontWeight: 700, lineHeight: '18px' }}>{LIVE.trendLabel}</div>
          </div>
        </div>
        <svg className="draw" width="326" height="104" viewBox="0 0 326 104" style={{ display: 'inline-block', flexShrink: 0 }}>
          <rect x="0" y="40" width="326" height="36" rx="8" fill="#EEEEFE" />
          <path d="M180 50 C200 36 215 18 235 16 C255 14 270 30 290 44 C305 52 315 56 326 58 L326 74 C315 72 305 68 290 62 C270 50 255 40 235 40 C215 42 200 52 180 50 Z" fill="#5B5BF0" style={{ opacity: 0.14 }} />
          <path className="main" d="M0 62 C30 61 60 60 90 60 C120 60 135 62 150 60 C165 58 172 54 180 50" fill="none" stroke="#5B5BF0" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M180 50 C200 40 215 28 235 28 C255 28 270 40 290 52 C305 60 315 64 326 66" fill="none" stroke="#5B5BF0" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" />
          <circle cx="150" cy="60" r="10" fill="#5B5BF0" />
          <text x="144" y="64" fontFamily="Nunito Sans" fontSize="11" fontWeight="800" fill="#FFFFFF">🍝</text>
          <circle cx="180" cy="50" r="6" fill="#5B5BF0" stroke="#FFFFFF" strokeWidth="3" />
          <text x="0" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">10h</text>
          <text x="150" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">12h30</text>
          <text x="226" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">13h30</text>
          <text x="302" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">15h</text>
        </svg>
        <div style={{ alignItems: 'start', display: 'flex', gap: '10px', paddingTop: '2px' }}>
          <Img src={IMG.moAvatar} w={30} h={30} />
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', lineHeight: '20px' }}>
            <span style={{ fontWeight: 700 }}>Tes penne de midi</span> (≈ 82 g de glucides) te font monter. Pic vers ~210 à 13h30, puis tu redescends. C’est attendu, pas d’inquiétude.
          </div>
        </div>
      </div>

      {/* Carte « Maintenant » */}
      {now === 'open' && (
        <div
          className="rise"
          style={{
            backgroundColor: '#5B5BF0', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '10px', marginLeft: '15px', marginRight: '15px',
            marginTop: '12px', padding: '16px', ['--i' as string]: 1,
          }}
        >
          <div style={{ color: '#C9C9FF', fontFamily: FONT, fontSize: '12px', fontWeight: 800, letterSpacing: '0.08em', lineHeight: '16px', textTransform: 'uppercase' }}>Maintenant</div>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '18px', fontWeight: 700, lineHeight: '24px' }}>
            Une marche de 10 min maintenant adoucirait ton pic d’environ 30.
          </div>
          <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
            <button
              className="tap"
              onClick={() => { setNow('going'); nav.toast('Super ! Je te préviens quand tu redescends 🚶'); }}
              style={{ backgroundColor: '#FFFFFF', borderRadius: '999px', paddingBlock: '10px', paddingInline: '18px' }}
            >
              <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>J’y vais</div>
            </button>
            <button className="tap" onClick={() => setNow('hidden')} style={{ backgroundColor: '#FFFFFF2E', borderRadius: '999px', paddingBlock: '10px', paddingInline: '18px' }}>
              <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px' }}>Pas maintenant</div>
            </button>
          </div>
        </div>
      )}
      {now === 'going' && (
        <div
          className="pop"
          style={{
            alignItems: 'center', backgroundColor: '#EAF7EE', borderRadius: '20px', display: 'flex', gap: '10px', marginLeft: '15px', marginRight: '15px',
            marginTop: '12px', paddingBlock: '12px', paddingInline: '14px',
          }}
        >
          <div style={{ alignItems: 'center', backgroundColor: '#4CB86A', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '26px', justifyContent: 'center', width: '26px' }}>
            <svg width="12" height="12" viewBox="0 0 20 20" style={{ display: 'inline-block', flexShrink: 0 }}>
              <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', fontWeight: 600, lineHeight: '18px' }}>
            Marche en cours. Je te préviens quand tu redescends.
          </div>
        </div>
      )}

      {/* À apprendre aujourd'hui */}
      <button
        className="tap rise"
        onClick={() => nav.set({ hubTab: 'parcours' })}
        style={{
          alignItems: 'center', borderColor: '#EEF0F7', borderRadius: '20px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', gap: '12px', marginLeft: '15px',
          marginRight: '15px', marginTop: '12px', paddingBlock: '12px', paddingInline: '14px', ['--i' as string]: 2,
        }}
      >
        <div style={{ alignItems: 'center', borderColor: '#5B5BF0', borderRadius: '999px', borderStyle: 'solid', borderWidth: '3px', display: 'flex', flexShrink: 0, height: '32px', justifyContent: 'center', width: '32px' }}>
          <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '12px', fontWeight: 800, lineHeight: '16px' }}>3</div>
        </div>
        <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1 }}>
          <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' }}>À apprendre aujourd’hui · 2 min</div>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>Lire les flèches de ton capteur</div>
        </div>
        <Chevron />
      </button>
    </>
  );
}
