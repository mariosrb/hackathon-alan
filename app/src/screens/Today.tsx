// 0 · Today d'Alan + ligne « Mon diabète » (artboard Paper F1-1)
import type { CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { Chevron, FlagSwitch, FONT, ScreenRoot, StatusBar } from '../ui';
import { t } from '../lib/i18n';

const row: CSSProperties = {
  alignItems: 'center', backgroundColor: '#FBFBFE', borderColor: '#EEF0F7', borderRadius: '20px', borderStyle: 'solid', borderWidth: '1px',
  display: 'flex', flexShrink: 0, gap: '14px', height: '62px', paddingLeft: '14px', paddingRight: '16px', width: '100%',
};
const emoji: CSSProperties = { color: '#000000', flexShrink: 0, fontFamily: '"Inter", system-ui, sans-serif', fontSize: '24px', lineHeight: '30px', textAlign: 'center', width: '32px' };
const rowTitle: CSSProperties = { color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '17px', fontWeight: 600, lineHeight: '22px' };
const rowMeta: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '15px', lineHeight: '18px' };
const tabLabel: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' };

export function Drop({ size = 32, id = 'drop-grad' }: { size?: number; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ flexShrink: 0, display: 'inline-block' }}>
      <defs>
        <linearGradient id={id} x1="8" y1="4" x2="24" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF9BB0" />
          <stop offset="1" stopColor="#E8456B" />
        </linearGradient>
      </defs>
      <path d="M16 3C16 3 6 14.5 6 20.5C6 26 10.5 30 16 30C21.5 30 26 26 26 20.5C26 14.5 16 3 16 3Z" fill={`url(#${id})`} />
      <ellipse cx="12.5" cy="19" rx="2.5" ry="4" fill="#FFFFFF" style={{ opacity: 0.55 }} />
    </svg>
  );
}

export default function Today({ nav }: ScreenProps) {
  const openDiabete = () => {
    if (nav.state.onboarded) {
      nav.set({ hubTab: 'aujourdhui' });
      nav.go('hub');
    } else {
      nav.go('depuis');
    }
  };
  const notInDemo = () => nav.toast(t('Pas dans la démo', 'Not in the demo'));

  const others = [
    { e: '❓', t: 'Weekly quiz', m: '4 - 20' },
    { e: '👟', t: 'Go for a walk', m: '10 - 100' },
    { e: '🪶', t: 'Breathe', m: '10' },
  ];

  return (
    <ScreenRoot>
      <div style={{ backgroundImage: 'linear-gradient(in oklab 180deg, #FBE3CC 0%, #FDF1E6 100%)', display: 'flex', flexDirection: 'column', flexShrink: 0, paddingBottom: '14px' }}>
        <StatusBar />
        <div style={{ alignItems: 'center', display: 'flex', gap: '8px', paddingInline: '15px', paddingTop: '4px' }}>
          <div style={{ alignItems: 'center', backgroundColor: '#EF8A5A', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '40px', justifyContent: 'center', width: '40px' }}>
            <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>DA</div>
          </div>
          <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF8C', borderRadius: '14px', display: 'flex', flexBasis: '0%', flexGrow: 1, gap: '8px', height: '40px', paddingInline: '14px' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
              <circle cx="11" cy="11" r="7" fill="none" stroke="#9A9AAE" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M20 20l-4-4" fill="none" stroke="#9A9AAE" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <div style={{ color: '#9A9AAE', fontFamily: FONT, fontSize: '15px', lineHeight: '18px' }}>Search</div>
          </div>
          <div style={{ alignItems: 'center', backgroundColor: '#FFFFFFB3', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '40px', justifyContent: 'center', width: '40px' }}>
            <div style={{ backgroundImage: 'radial-gradient(circle farthest-corner at 35% 30% in oklab, #8C8CFF 0%, #3B3BC9 100%)', borderRadius: '999px', flexShrink: 0, height: '18px', width: '18px' }} />
          </div>
          <FlagSwitch />
        </div>
        <div style={{ alignItems: 'baseline', display: 'flex', justifyContent: 'space-between', paddingInline: '20px', paddingTop: '22px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '22px', fontWeight: 700, lineHeight: '28px' }}>500 berries today</div>
          <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '15px', lineHeight: '18px' }}>2 966 steps</div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingInline: '15px', paddingTop: '12px' }}>
        <button
          className="tap"
          onClick={openDiabete}
          style={{ ...row, backgroundColor: '#FFFFFF', borderColor: '#5B5BF0', borderWidth: '1.5px', boxShadow: '#5B5BF073 0px 8px 20px -10px' }}
        >
          <Drop id="today-drop" />
          <div style={rowTitle}>{t('Mon diabète', 'My diabetes')}</div>
          <div style={{ backgroundColor: '#EEEEFE', borderRadius: '999px', paddingBlock: '4px', paddingInline: '10px' }}>
            <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '13px', fontWeight: 700, lineHeight: '16px' }}>{t('Nouveau', 'New')}</div>
          </div>
          <Chevron />
        </button>
        {others.map((o) => (
          <button key={o.t} className="tap" onClick={notInDemo} style={row}>
            <div style={emoji}>{o.e}</div>
            <div style={rowTitle}>{o.t}</div>
            <div style={rowMeta}>{o.m}</div>
            <Chevron />
          </button>
        ))}
      </div>

      <div style={{ alignItems: 'center', bottom: '24px', display: 'flex', gap: '8px', left: '12px', position: 'absolute', width: '366px' }}>
        <div style={{ alignItems: 'center', backgroundColor: '#FFFFFFF2', borderColor: '#ECEEF5', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1px', boxShadow: '#1E1E3C40 0px 10px 30px -12px', display: 'flex', flexBasis: '0%', flexGrow: 1, height: '62px', justifyContent: 'space-around', paddingInline: '6px' }}>
          <div style={{ alignItems: 'center', backgroundColor: '#F0F0F4', borderRadius: '999px', display: 'flex', flexDirection: 'column', gap: '2px', paddingBlock: '6px', paddingInline: '14px' }}>
            <div style={{ backgroundColor: '#5B5BF0', borderRadius: '6px', flexShrink: 0, height: '18px', width: '18px' }} />
            <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '12px', fontWeight: 600, lineHeight: '16px' }}>Today</div>
          </div>
          <button className="tap" onClick={notInDemo} style={tabLabel}>Consult</button>
          <button className="tap" onClick={notInDemo} style={tabLabel}>Insurance</button>
          <button className="tap" onClick={notInDemo} style={tabLabel}>Essentials</button>
        </div>
        <button
          className="tap"
          onClick={notInDemo}
          aria-label="Mo"
          style={{ backgroundImage: 'radial-gradient(circle farthest-corner at 50% 70% in oklab, #F3EBDD 0%, #F3EBDD 38%, #6E5CF0 39%)', backgroundOrigin: 'border-box', borderColor: '#FFFFFF', borderRadius: '999px', borderStyle: 'solid', borderWidth: '2px', boxShadow: '#1E1E3C59 0px 10px 30px -12px', flexShrink: 0, height: '62px', width: '62px' }}
        />
      </div>
    </ScreenRoot>
  );
}
