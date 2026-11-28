// En-tête du hub : barre d'état sur dégradé pêche + bouton retour + grand titre.
import type { ReactNode } from 'react';
import { BackIcon, FONT, StatusBar } from '../../ui';
import { t } from '../../lib/i18n';

export default function Header({ title, onBack, small, right }: { title: string; onBack: () => void; small?: boolean; right?: ReactNode }) {
  return (
    <div style={{ backgroundImage: 'linear-gradient(in oklab 180deg, #FBE3CC 0%, #FFFFFF 100%)', display: 'flex', flexDirection: 'column', flexShrink: 0, paddingBottom: '6px' }}>
      <StatusBar />
      <div style={{ alignItems: 'center', display: 'flex', gap: '12px', paddingInline: '15px', paddingTop: '6px' }}>
        <button
          className="tap"
          aria-label={t('Retour', 'Back')}
          onClick={onBack}
          style={{
            alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#ECEEF5', borderRadius: '14px', borderStyle: 'solid', borderWidth: '1px',
            display: 'flex', flexShrink: 0, height: '40px', justifyContent: 'center', width: '40px',
          }}
        >
          <BackIcon />
        </button>
        <div style={{ color: '#2B2B3A', flexGrow: 1, fontFamily: FONT, fontSize: small ? '22px' : '24px', fontWeight: 800, lineHeight: small ? '28px' : '30px' }}>{title}</div>
        {right}
      </div>
    </div>
  );
}
