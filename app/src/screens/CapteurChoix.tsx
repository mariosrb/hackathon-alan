// 7 · Choisir son capteur (Paper U6-1)
import type { CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { t } from '../lib/i18n';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';

const selectedCard: CSSProperties = {
  alignItems: 'center', backgroundImage: 'linear-gradient(in oklab 180deg, #F1F1FF 0%, #E2E2FF 100%)', backgroundOrigin: 'border-box', borderColor: '#5B5BF0',
  borderRadius: '22px', borderStyle: 'solid', borderWidth: '2px', display: 'flex', flexShrink: 0, gap: '14px', height: '76px', paddingInline: '18px',
};
const otherCard: CSSProperties = {
  alignItems: 'center', backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px', display: 'flex',
  flexShrink: 0, gap: '14px', height: '76px', paddingInline: '18px',
};

function Check({ on }: { on: boolean }) {
  return on ? (
    <div style={{ alignItems: 'center', backgroundColor: '#5B5BF0', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '24px', justifyContent: 'center', width: '24px' }}>
      <svg width="12" height="12" viewBox="0 0 12 12" style={{ display: 'inline-block', flexShrink: 0 }}>
        <path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  ) : (
    <div style={{ borderColor: '#D5D7E6', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1.5px', flexShrink: 0, height: '24px', width: '24px' }} />
  );
}

const SENSORS = [
  { id: 'libre' as const, name: 'FreeStyle Libre', sub: 'Libre 2, Libre 3', ring: { borderColor: '#FFD25A', borderRadius: '999px' } },
  { id: 'dexcom' as const, name: 'Dexcom', sub: 'G6, G7, ONE+', ring: { borderColor: '#5FB86C', borderRadius: '14px' } },
];

export default function CapteurChoix({ nav }: ScreenProps) {
  const sel = nav.state.sensor;
  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar onClose={() => nav.go('today')} />
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '14px', paddingInline: '28px', paddingTop: '70px' }}>
        <Img className="pop" src={IMG.moAvatar} w={76} h={76} />
        <div className="rise" style={{ '--i': 1, color: '#2B2B3A', fontFamily: FONT, fontSize: '25px', fontWeight: 700, lineHeight: '31px', textAlign: 'center' } as CSSProperties}>
          {t('Connectons ton capteur', 'Let’s connect your sensor')}
        </div>
        <div className="rise" style={{ '--i': 2, color: '#55586F', fontFamily: FONT, fontSize: '16px', lineHeight: '23px', textAlign: 'center' } as CSSProperties}>
          {t('Ça prend 10 secondes. Je récupère aussi tes dernières heures de données.', 'It takes 10 seconds. I’ll also pull in your last few hours of data.')}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingInline: '22px', paddingTop: '56px' }}>
        {SENSORS.map((s, i) => {
          const on = sel === s.id;
          return (
            <button
              key={s.id}
              className="tap rise"
              onClick={() => nav.set({ sensor: s.id })}
              style={{ ...(on ? selectedCard : otherCard), '--i': 3 + i } as CSSProperties}
            >
              <div style={{ backgroundColor: '#FFFFFF', borderStyle: 'solid', borderWidth: '5px', boxShadow: '#0000001F 0px 2px 6px', flexShrink: 0, height: '44px', width: '44px', ...s.ring }} />
              <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
                <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '17px', fontWeight: 700, lineHeight: '22px' }}>{s.name}</div>
                <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>{s.sub}</div>
              </div>
              <Check on={on} />
            </button>
          );
        })}
        <div style={{ paddingTop: '6px', textAlign: 'center' }}>
          <button
            className="tap"
            onClick={() => nav.toast(t('On ajoute bientôt d’autres capteurs', 'More sensors are coming soon'))}
            style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px', textAlign: 'center' }}
          >
            {t('J’ai un autre capteur', 'I have another sensor')}
          </button>
        </div>
      </div>
      <div style={{ alignItems: 'center', bottom: '34px', display: 'flex', flexDirection: 'column', gap: '14px', left: '22px', position: 'absolute', width: '346px' }}>
        <PrimaryButton onClick={() => nav.go('capteur-connexion')} style={{ width: '346px' }}>
          {sel === 'libre' ? t('Connecter mon FreeStyle Libre', 'Connect my FreeStyle Libre') : t('Connecter mon Dexcom', 'Connect my Dexcom')}
        </PrimaryButton>
        <div style={{ alignItems: 'center', display: 'flex', gap: '6px' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="#7A7D96" strokeWidth="2" strokeLinecap="round" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="#7A7D96" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>{t('Tes données restent privées et chiffrées', 'Your data stays private and encrypted')}</div>
        </div>
      </div>
    </ScreenRoot>
  );
}
