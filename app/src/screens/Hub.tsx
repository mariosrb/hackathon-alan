// 13-16 · Mon diabète : hub à onglets (Aujourd'hui, Parcours, Repas, Mo)
import type { ScreenProps } from '../store';
import { FONT, ScreenRoot } from '../ui';
import Header from './hub/Header';
import TabBar from './hub/TabBar';
import Aujourdhui from './hub/Aujourdhui';
import Parcours from './hub/Parcours';
import Repas from './hub/Repas';
import Mo from './hub/Mo';

const TITLES = { aujourdhui: 'Mon diabète', parcours: 'Mon diabète', repas: 'Mes repas', mo: 'Parler à Mo' } as const;

export default function Hub({ nav }: ScreenProps) {
  const tab = nav.state.hubTab;
  return (
    <ScreenRoot>
      <Header title={TITLES[tab]} small={tab === 'mo'} onBack={() => nav.go('today')} right={tab === 'mo' ? <DoctorButton onClick={() => nav.go('medecin')} /> : undefined} />
      {tab === 'aujourdhui' && <Aujourdhui nav={nav} />}
      {tab === 'parcours' && <Parcours nav={nav} />}
      {tab === 'repas' && <Repas nav={nav} />}
      {tab === 'mo' && <Mo nav={nav} />}
      <TabBar nav={nav} />
    </ScreenRoot>
  );
}

// En haut à droite du chat : parler à un vrai médecin de l'équipe Alan
function DoctorButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="tap"
      onClick={onClick}
      aria-label="Parler à un médecin Alan"
      style={{ alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #ECEEF5', borderRadius: '999px', display: 'flex', flexShrink: 0, gap: '6px', height: '36px', paddingInline: '12px' }}
    >
      <StethoscopeIcon />
      <span style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 700 }}>Médecin</span>
    </button>
  );
}

export function StethoscopeIcon({ color = '#5B5BF0', size = 18 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
      <path d="M5 3v6a5 5 0 0 0 10 0V3M5 3H3.5M15 3h1.5M10 14v2a5 5 0 0 0 10 0v-2" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="12" r="2" fill="none" stroke={color} strokeWidth="2" />
    </svg>
  );
}
