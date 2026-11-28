// Barre d'onglets du hub « Mon diabète » (Paper 1CP-1), avec le bouton photo central surélevé.
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { HubTab, Nav } from '../../store';
import { FONT, Img } from '../../ui';
import { IMG } from '../../data';
import { t } from '../../lib/i18n';

const ACTIVE = '#5B5BF0';
const INACTIVE = '#2B2B3A';

function Slot({ active, width, onClick, icon, label }: { active: boolean; width: number; onClick: () => void; icon: ReactNode; label: string }) {
  const style: CSSProperties = {
    alignItems: 'center', backgroundColor: active ? '#EEEEFE' : 'transparent', borderRadius: '999px', display: 'flex', flexDirection: 'column', flexShrink: 0,
    gap: '2px', height: '52px', justifyContent: 'center', width: `${width}px`,
  };
  return (
    <button className="tap" onClick={onClick} aria-label={label} aria-current={active ? 'page' : undefined} style={style}>
      {icon}
      <div style={{ color: active ? ACTIVE : INACTIVE, fontFamily: FONT, fontSize: '10px', fontWeight: active ? 700 : 600, lineHeight: '12px' }}>{label}</div>
    </button>
  );
}

export default function TabBar({ nav }: { nav: Nav }) {
  const tab = nav.state.hubTab;
  const to = (hubTab: HubTab) => () => { if (hubTab !== tab) nav.set({ hubTab }); };
  const c = (t: HubTab) => (t === tab ? ACTIVE : INACTIVE);
  const [menu, setMenu] = useState(false); // le bouton central ouvre : photo du repas | scanner un produit
  const toPhoto = () => { setMenu(false); nav.set({ photoUrl: undefined, draft: undefined }); nav.go('photo'); };
  const toScan = () => { setMenu(false); nav.set({ product: undefined }); nav.go('scan'); };

  return (
    <>
    {menu && <CaptureMenu onPhoto={toPhoto} onScan={toScan} onClose={() => setMenu(false)} />}
    <div
      style={{
        alignItems: 'center', backgroundColor: '#FFFFFFF5', borderColor: '#ECEEF5', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1px', bottom: '26px',
        boxShadow: '#1E1E3C47 0px 12px 30px -12px', display: 'flex', height: '66px', justifyContent: 'space-between', left: '15px', paddingInline: '6px',
        position: 'absolute', width: '360px', zIndex: 5,
      }}
    >
      <Slot
        active={tab === 'aujourdhui'} width={68} onClick={to('aujourdhui')} label={t('Aujourd’hui', 'Today')}
        icon={
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M3 12h4l2-5 4 10 2-5h6" fill="none" stroke={c('aujourdhui')} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        }
      />
      <Slot
        active={tab === 'parcours'} width={64} onClick={to('parcours')} label={t('Guide', 'Guide')}
        icon={
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M5 19V5M5 5c3-2 6 2 9 0s4-1 5 0v8c-1-1-2-2-5 0s-6-2-9 0" fill="none" stroke={c('parcours')} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        }
      />
      <button
        className="tap"
        aria-label={menu ? t('Fermer', 'Close') : t('Photo du repas ou scan d’un produit', 'Meal photo or product scan')}
        aria-expanded={menu}
        onClick={() => setMenu((m) => !m)}
        style={{
          alignItems: 'center', backgroundColor: '#5B5BF0', borderColor: '#FFFFFF', borderRadius: '999px', borderStyle: 'solid', borderWidth: '4px',
          boxShadow: '#5B5BF0B3 0px 10px 22px -8px', display: 'flex', flexShrink: 0, height: '62px', justifyContent: 'center', marginTop: '-26px', width: '62px',
        }}
      >
        {menu ? (
          <svg width="22" height="22" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        ) : (
          <CameraIcon color="#FFFFFF" />
        )}
      </button>
      <Slot
        active={tab === 'repas'} width={64} onClick={to('repas')} label={t('Repas', 'Meals')}
        icon={
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M4 3v8a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 0-3 3-3 6s1 4 3 4v8" fill="none" stroke={c('repas')} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        }
      />
      <Slot active={tab === 'mo'} width={64} onClick={to('mo')} label="Mo" icon={<Img src={IMG.moAvatar} w={24} h={24} />} />
    </div>
    </>
  );
}

function CameraIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3.5" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BarcodeIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <path d="M7 8v8M10 8v8M13 8v8M16 8v8" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// Petit menu qui sort au-dessus du bouton central : à gauche la photo du repas, à droite le scan d'un produit.
function CaptureMenu({ onPhoto, onScan, onClose }: { onPhoto: () => void; onScan: () => void; onClose: () => void }) {
  const choice = (icon: ReactNode, title: string, sub: string, onClick: () => void, i: number) => (
    <button
      className="tap pop"
      onClick={onClick}
      style={{
        alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: '24px', boxShadow: '#1E1E3C40 0px 14px 30px -12px', display: 'flex', flexDirection: 'column',
        gap: '8px', padding: '18px 10px 16px', width: '150px', ['--i' as string]: i,
      } as CSSProperties}
    >
      <div style={{ alignItems: 'center', backgroundColor: '#EEEEFE', borderRadius: '999px', display: 'flex', height: '52px', justifyContent: 'center', width: '52px' }}>{icon}</div>
      <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 800, lineHeight: '20px' }}>{title}</div>
      <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '12px', lineHeight: '16px', textAlign: 'center' }}>{sub}</div>
    </button>
  );
  return (
    <>
      <div className="fade-in" onClick={onClose} style={{ backgroundColor: '#0A0A1459', inset: 0, position: 'absolute', zIndex: 4 }} />
      <div style={{ bottom: '112px', display: 'flex', gap: '14px', justifyContent: 'center', left: 0, position: 'absolute', width: '100%', zIndex: 6 }}>
        {choice(<CameraIcon color={ACTIVE} size={26} />, t('Mon repas', 'My meal'), t('Prendre l’assiette en photo', 'Take a photo of your plate'), onPhoto, 0)}
        {choice(<BarcodeIcon color={ACTIVE} size={26} />, t('Un produit', 'A product'), t('Scanner le code-barres', 'Scan the barcode'), onScan, 1)}
      </div>
    </>
  );
}
