// Feuille du bas pour changer la quantité d'un aliment (écran 11) : curseur, − / +, retirer l'aliment.
import { useState } from 'react';
import type { MealItem } from '../api';
import { FONT, PrimaryButton } from '../ui';
import { t } from '../lib/i18n';

export default function QtySheet({ item, busy, onSave, onRemove, onClose }: {
  item: MealItem; busy: boolean; onSave: (grams: number) => void; onRemove: () => void; onClose: () => void;
}) {
  const { min, max, step } = item.editor;
  const [grams, setGrams] = useState(item.grams);
  const clamp = (g: number) => Math.min(max, Math.max(min, Math.round(g / step) * step));
  const stepBtn = { alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '999px', display: 'flex', height: '44px', justifyContent: 'center', width: '44px' } as const;

  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, backgroundColor: '#14142B66', display: 'flex', alignItems: 'flex-end', zIndex: 50 }}>
      <div className="rise" onClick={(e) => e.stopPropagation()}
        style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: '28px', borderTopRightRadius: '28px', display: 'flex', flexDirection: 'column', gap: '16px', padding: '22px 22px 34px', width: '100%' }}>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '18px', fontWeight: 700, lineHeight: '24px' }}>{item.name}</div>
        <div style={{ alignItems: 'center', display: 'flex', gap: '16px', justifyContent: 'center' }}>
          <button className="tap" aria-label={t('Moins', 'Less')} onClick={() => setGrams((g) => clamp(g - step))} style={stepBtn}>
            <span style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '24px', fontWeight: 700 }}>−</span>
          </button>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '34px', fontWeight: 800, minWidth: '120px', textAlign: 'center' }}>{grams} g</div>
          <button className="tap" aria-label={t('Plus', 'More')} onClick={() => setGrams((g) => clamp(g + step))} style={stepBtn}>
            <span style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '24px', fontWeight: 700 }}>+</span>
          </button>
        </div>
        <input type="range" aria-label={t('Quantité en grammes', 'Amount in grams')} min={min} max={max} step={step} value={grams}
          onChange={(e) => setGrams(Number(e.target.value))} style={{ accentColor: '#5B5BF0', width: '100%' }} />
        <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '13px', lineHeight: '17px', textAlign: 'center' }}>
          {t(`Mo estimait entre ${item.grams_range[0]} et ${item.grams_range[1]} g`, `Mo estimated between ${item.grams_range[0]} and ${item.grams_range[1]} g`)}
        </div>
        <PrimaryButton disabled={busy} onClick={() => onSave(grams)}>{busy ? t('Un instant…', 'One moment…') : t('Valider', 'Confirm')}</PrimaryButton>
        <button className="tap" disabled={busy} onClick={onRemove} style={{ color: '#C2621F', fontFamily: FONT, fontSize: '15px', fontWeight: 600, textAlign: 'center' }}>
          {t('Je n’en ai pas mangé, retirer', 'I didn’t eat it, remove')}
        </button>
      </div>
    </div>
  );
}
