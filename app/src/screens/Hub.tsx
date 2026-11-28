// 13-16 · Mon diabète : hub à onglets (Aujourd'hui, Mon guide, Repas, Mo)
import type { ScreenProps } from '../store';
import { FlagSwitch, FONT, ScreenRoot } from '../ui';
import Header from './hub/Header';
import TabBar from './hub/TabBar';
import Aujourdhui from './hub/Aujourdhui';
import Guide from './hub/Guide';
import Repas from './hub/Repas';
import Mo from './hub/Mo';
import { t } from '../lib/i18n';

const titles = () => ({ aujourdhui: t('Mon diabète', 'My diabetes'), parcours: t('Mon guide', 'My guide'), repas: t('Mes repas', 'My meals'), mo: t('Parler à Mo', 'Talk to Mo') });

export default function Hub({ nav }: ScreenProps) {
  const tab = nav.state.hubTab;
  return (
    <ScreenRoot>
      <Header title={titles()[tab]} small={tab === 'mo'} onBack={() => nav.go('today')} right={tab === 'mo' ? <DoctorButton onClick={() => nav.go('medecin')} /> : tab === 'aujourdhui' ? <FlagSwitch /> : undefined} />
      {tab === 'aujourdhui' && <Aujourdhui nav={nav} />}
      {tab === 'parcours' && <Guide nav={nav} />}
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
      aria-label={t('Parler à un médecin Alan', 'Talk to an Alan doctor')}
      style={{ alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #ECEEF5', borderRadius: '999px', display: 'flex', flexShrink: 0, gap: '6px', height: '36px', paddingInline: '12px' }}
    >
      <StethoscopeIcon />
      <span style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 700 }}>{t('Médecin', 'Doctor')}</span>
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
