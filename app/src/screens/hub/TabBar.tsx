// Barre d'onglets du hub « Mon diabète » (Paper 1CP-1), avec le bouton photo central surélevé.
import type { CSSProperties, ReactNode } from 'react';
import type { HubTab, Nav } from '../../store';
import { FONT, Img } from '../../ui';
import { IMG } from '../../data';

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

  return (
    <div
      style={{
        alignItems: 'center', backgroundColor: '#FFFFFFF5', borderColor: '#ECEEF5', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1px', bottom: '26px',
        boxShadow: '#1E1E3C47 0px 12px 30px -12px', display: 'flex', height: '66px', justifyContent: 'space-between', left: '15px', paddingInline: '6px',
        position: 'absolute', width: '360px', zIndex: 5,
      }}
    >
      <Slot
        active={tab === 'aujourdhui'} width={68} onClick={to('aujourdhui')} label="Aujourd’hui"
        icon={
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M3 12h4l2-5 4 10 2-5h6" fill="none" stroke={c('aujourdhui')} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        }
      />
      <Slot
        active={tab === 'parcours'} width={64} onClick={to('parcours')} label="Parcours"
        icon={
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M5 19V5M5 5c3-2 6 2 9 0s4-1 5 0v8c-1-1-2-2-5 0s-6-2-9 0" fill="none" stroke={c('parcours')} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        }
      />
      <button
        className="tap"
        aria-label="Photographier un repas"
        onClick={() => { nav.set({ photoUrl: undefined, draft: undefined }); nav.go('photo'); }}
        style={{
          alignItems: 'center', backgroundColor: '#5B5BF0', borderColor: '#FFFFFF', borderRadius: '999px', borderStyle: 'solid', borderWidth: '4px',
          boxShadow: '#5B5BF0B3 0px 10px 22px -8px', display: 'flex', flexShrink: 0, height: '62px', justifyContent: 'center', marginTop: '-26px', width: '62px',
        }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="13" r="3.5" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <Slot
        active={tab === 'repas'} width={64} onClick={to('repas')} label="Repas"
        icon={
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M4 3v8a3 3 0 0 0 6 0V3M7 3v18M17 3c-2 0-3 3-3 6s1 4 3 4v8" fill="none" stroke={c('repas')} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        }
      />
      <Slot active={tab === 'mo'} width={64} onClick={to('mo')} label="Mo" icon={<Img src={IMG.moAvatar} w={24} h={24} />} />
    </div>
  );
}
