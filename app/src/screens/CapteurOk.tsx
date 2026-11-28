// 9 · C'est connecté (Paper WB-1)
import type { CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { Chevron, FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';

const numBadge: CSSProperties = { alignItems: 'center', backgroundColor: '#5B5BF0', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '20px', justifyContent: 'center', width: '20px' };
const numText: CSSProperties = { color: '#FFFFFF', fontFamily: FONT, fontSize: '11px', fontWeight: 800, lineHeight: '14px' };
const bodyText: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', lineHeight: '19px' };
const iconBox: CSSProperties = { alignItems: 'center', backgroundColor: '#EEEEFE', borderRadius: '10px', display: 'flex', flexShrink: 0, height: '32px', justifyContent: 'center', width: '32px' };

export default function CapteurOk({ nav }: ScreenProps) {
  const on = nav.state.alertsOn;
  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar onClose={() => nav.go('today')} />
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '6px', paddingInline: '24px', paddingTop: '4px' }}>
        <div className="pop" style={{ alignItems: 'center', backgroundColor: '#4CB86A', borderRadius: '999px', boxShadow: '#4CB86A99 0px 8px 20px -8px', display: 'flex', flexShrink: 0, height: '36px', justifyContent: 'center', width: '36px' }}>
          <svg width="20" height="20" viewBox="0 0 20 20" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '22px', fontWeight: 700, lineHeight: '28px', textAlign: 'center' }}>C’est connecté !</div>
        <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '15px', lineHeight: '18px', textAlign: 'center' }}>J’ai récupéré tes 6 dernières heures.</div>
      </div>
      <div className="rise" style={{ '--i': 1, backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '24px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column', gap: '8px', marginLeft: '15px', marginRight: '15px', marginTop: '14px', paddingBlock: '14px', paddingInline: '16px' } as CSSProperties}>
        <div style={{ alignItems: 'baseline', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>Ta matinée, expliquée</div>
          <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>
            <span style={{ color: '#2B2B3A', fontWeight: 800 }}>132</span> mg/dL · stable
          </div>
        </div>
        <svg className="draw" width="326" height="104" viewBox="0 0 326 104" style={{ display: 'inline-block', flexShrink: 0 }}>
          <rect x="0" y="34" width="326" height="40" rx="8" fill="#EEEEFE" />
          <path className="main" d="M0 62 C20 61 40 58 60 56 C80 54 92 18 112 14 C132 10 144 34 160 50 C176 62 196 62 220 60 C240 58 270 56 300 54" fill="none" stroke="#5B5BF0" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M300 54 C310 54 318 55 326 55" fill="none" stroke="#5B5BF0" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 5" />
          <circle cx="300" cy="54" r="5.5" fill="#5B5BF0" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="112" cy="14" r="11" fill="#5B5BF0" />
          <text x="108.5" y="18.5" fontFamily="Nunito Sans" fontSize="12" fontWeight="800" fill="#FFFFFF">1</text>
          <circle cx="186" cy="62" r="11" fill="#5B5BF0" />
          <text x="182.5" y="66.5" fontFamily="Nunito Sans" fontSize="12" fontWeight="800" fill="#FFFFFF">2</text>
          <text x="0" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">6h</text>
          <text x="100" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">8h</text>
          <text x="200" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">10h</text>
          <text x="286" y="100" fontFamily="Nunito Sans" fontSize="11" fill="#8A8DA8">12h</text>
        </svg>
        <div style={{ alignItems: 'start', display: 'flex', gap: '10px' }}>
          <div style={numBadge}><div style={numText}>1</div></div>
          <div style={bodyText}>
            <span style={{ fontWeight: 700 }}>8h, ton petit-déj</span> t’a fait monter à 185. C’est normal après un repas.
          </div>
        </div>
        <div style={{ alignItems: 'start', display: 'flex', gap: '10px' }}>
          <div style={numBadge}><div style={numText}>2</div></div>
          <div style={bodyText}>
            <span style={{ fontWeight: 700 }}>Vers 10h, tu es revenu dans ta zone</span>, et tu y es depuis. C’est exactement ce qu’on veut.
          </div>
        </div>
      </div>
      <div className="rise" style={{ '--i': 2, alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '20px', display: 'flex', gap: '10px', marginLeft: '15px', marginRight: '15px', marginTop: '10px', paddingBlock: '12px', paddingInline: '14px' } as CSSProperties}>
        <Img src={IMG.moAvatar} w={36} h={36} />
        <div style={{ ...bodyText, flexBasis: '0%', flexGrow: 1 }}>Jusqu’au déjeuner, tu devrais rester stable. Rien à faire pour l’instant.</div>
      </div>
      <div className="rise" style={{ '--i': 3, borderColor: '#EEF0F7', borderRadius: '20px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column', marginLeft: '15px', marginRight: '15px', marginTop: '10px', paddingBlock: '2px', paddingInline: '14px' } as CSSProperties}>
        <button
          className="tap"
          role="switch"
          aria-checked={on}
          onClick={() => nav.set({ alertsOn: !on })}
          style={{ alignItems: 'center', borderBottomColor: '#EEF0F7', borderBottomStyle: 'solid', borderBottomWidth: '1px', display: 'flex', flexShrink: 0, gap: '12px', height: '54px' }}
        >
          <div style={iconBox}>
            <svg width="16" height="16" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" fill="none" stroke="#5B5BF0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px' }}>Me prévenir avant une hypo</div>
          <div style={{ alignItems: 'center', backgroundColor: on ? '#5B5BF0' : '#D9DAE6', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '26px', justifyContent: 'start', padding: '3px', width: '44px', transition: 'background-color 0.25s ease' }}>
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '999px', flexShrink: 0, height: '20px', width: '20px', transform: on ? 'translateX(18px)' : 'translateX(0)', transition: 'transform 0.25s cubic-bezier(0.23, 1, 0.32, 1)' }} />
          </div>
        </button>
        <button className="tap" onClick={() => nav.toast('Invitation envoyée (démo)')} style={{ alignItems: 'center', display: 'flex', flexShrink: 0, gap: '12px', height: '54px' }}>
          <div style={iconBox}>
            <svg width="16" height="16" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
              <circle cx="9" cy="8" r="3.5" fill="none" stroke="#5B5BF0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M19 8v6M16 11h6" fill="none" stroke="#5B5BF0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1 }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px' }}>Prévenir un proche aussi</div>
            <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' }}>Utile la nuit, quand on vit seul·e</div>
          </div>
          <Chevron />
        </button>
      </div>
      <div style={{ alignItems: 'center', bottom: '34px', display: 'flex', flexDirection: 'column', left: '22px', position: 'absolute', width: '346px' }}>
        <PrimaryButton
          style={{ width: '346px' }}
          onClick={() => {
            nav.set({ onboarded: true, hubTab: 'aujourdhui' });
            nav.go('hub');
          }}
        >
          Découvrir mon espace
        </PrimaryButton>
      </div>
    </ScreenRoot>
  );
}
