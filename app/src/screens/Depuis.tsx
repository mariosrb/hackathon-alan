// 1 · Depuis quand vis-tu avec ton diabète ? (artboard Paper GY-1)
import { useState, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { FONT, MedicalNote, ScreenRoot, StatusBar, TopBar } from '../ui';
import { Drop } from './Today';
import { t } from '../lib/i18n';

const card: CSSProperties = {
  alignItems: 'center', backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '24px', borderStyle: 'solid', borderWidth: '1px',
  display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '6px', height: '120px', justifyContent: 'center', paddingInline: '14px',
};
const cardSelected: CSSProperties = {
  backgroundImage: 'linear-gradient(in oklab 180deg, #F1F1FF 0%, #E2E2FF 100%)', backgroundOrigin: 'border-box', borderColor: '#5B5BF0', borderWidth: '2px',
};
const emoji: CSSProperties = { color: '#000000', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '26px', lineHeight: '32px' };
const label: CSSProperties = { color: '#5B5BF0', fontFamily: FONT, fontSize: '17px', fontWeight: 600, lineHeight: '22px', textAlign: 'center' };

export default function Depuis({ nav }: ScreenProps) {
  const [picked, setPicked] = useState(false);

  const pickNew = () => {
    if (picked) return;
    setPicked(true);
    window.setTimeout(() => nav.go('mo-hello'), 350);
  };

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar onClose={() => nav.go('today')} />
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '14px', paddingInline: '28px', paddingTop: '150px' }}>
        <Drop size={56} id="depuis-drop" />
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '25px', fontWeight: 700, lineHeight: '31px', textAlign: 'center' }}>
          {t('Depuis quand vis-tu avec ton diabète ?', 'How long have you been living with diabetes?')}
        </div>
        <div style={{ backgroundColor: '#EEEEFE', borderRadius: '999px', paddingBlock: '6px', paddingInline: '14px' }}>
          <div style={{ color: '#3434B8', fontFamily: FONT, fontSize: '15px', fontWeight: 500, lineHeight: '18px' }}>{t('Une seule réponse', 'One answer only')}</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '12px', paddingInline: '22px', paddingTop: '100px' }}>
        <button className="tap" onClick={pickNew} style={{ ...card, ...(picked ? cardSelected : null) }}>
          <div style={emoji}>🌱</div>
          <div style={{ ...label, ...(picked ? { color: '#2B2B3A' } : null) }}>{t('Je viens de l’apprendre', 'I just found out')}</div>
        </button>
        <button
          className="tap"
          onClick={() => nav.toast(t('Parcours « diabète connu » : bientôt', 'Path for people who’ve had diabetes a while: coming soon'))}
          style={{ ...card, opacity: picked ? 0.55 : 1 }}
        >
          <div style={emoji}>🗓️</div>
          <div style={label}>{t('Depuis un moment déjà', 'For a while now')}</div>
        </button>
      </div>
      <div style={{ bottom: '44px', left: '0px', position: 'absolute', width: '100%' }}>
        <MedicalNote />
      </div>
    </ScreenRoot>
  );
}
