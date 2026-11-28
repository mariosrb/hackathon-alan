// Le style de « Mon diabète », pris sur l'accueil d'Alan (screens/Today.tsx), partagé par l'accueil,
// la courbe en grand et le guide : lignes, cartes, titres de section, et l'« humeur » (couleur selon la glycémie).
import type { CSSProperties } from 'react';
import type { Forecast } from '../api';
import { FONT } from '../ui';
import { t } from './i18n';

// L'humeur de l'accueil : la couleur du halo de Mo, du fond de ta zone et de la phrase sous le chiffre.
// Mêmes couleurs que le reste de l'app (vert de ta zone, orange des montées, rose des hypos, violet Alan).
export type Mood = { aura: string; tint: string; fg: string; phrase: string };
export const MOODS = {
  calme: { aura: '#9FDDB3', tint: '#EAF7EE', fg: '#2E7D46' },
  monte: { aura: '#FFC896', tint: '#FFF1E6', fg: '#C2621F' },
  hypo: { aura: '#FFAFBC', tint: '#FDECEE', fg: '#C23A4E' },
  nuit: { aura: '#C7C7FF', tint: '#F1F1FE', fg: '#5B5BF0' },
};
export const ARROWS: Record<string, string> = { '↑': '↑', '↗': '↗', '→': '→', '↘': '↘', '↓': '↓' };

export function moodOf(fc: Forecast | undefined, hypoSoon: boolean, hour: number): Mood {
  const g = fc?.current?.glucose_mgdl;
  const arrow = fc?.trend?.arrow ?? '→';
  if (g === undefined) return { ...MOODS.calme, phrase: t('Je regarde ta courbe…', 'Looking at your curve…') };
  if (g < 70) return { ...MOODS.hypo, phrase: t('Sous ta zone', 'Below your range') };
  if (hypoSoon) return { ...MOODS.hypo, phrase: t('Ça descend', 'Dropping') };
  if (g > 180) return { ...MOODS.monte, phrase: t('Au-dessus de ta zone', 'Above your range') };
  if (arrow === '↗' || arrow === '↑') return { ...MOODS.monte, phrase: t('Ça monte doucement', 'Rising gently') };
  if (hour >= 22 || hour < 6) return { ...MOODS.nuit, phrase: t('Nuit tranquille', 'A quiet night') };
  if (arrow === '↘' || arrow === '↓') return { ...MOODS.calme, phrase: t('Dans ta zone, ça descend doucement', 'In your range, drifting down gently') };
  return { ...MOODS.calme, phrase: t('Tu es dans ta zone', 'You’re in your range') };
}


// Styles de l'accueil d'Alan (mêmes valeurs que screens/Today.tsx). Seul le haut (Mo, chiffre, courbe) suit
// l'humeur ; les blocs en dessous gardent ces couleurs fixes.
export const row: CSSProperties = {
  alignItems: 'center', backgroundColor: '#FBFBFE', borderColor: '#EEF0F7', borderRadius: '20px', borderStyle: 'solid', borderWidth: '1px',
  display: 'flex', flexShrink: 0, gap: '14px', height: '62px', paddingLeft: '14px', paddingRight: '16px', width: '100%',
};
export const rowEmoji: CSSProperties = { color: '#000000', flexShrink: 0, fontFamily: '"Inter", system-ui, sans-serif', fontSize: '26px', lineHeight: '32px', textAlign: 'center', width: '32px' };
export const rowTitle: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '17px', fontWeight: 600, lineHeight: '22px' };
export const rowSub: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '19px' };
export const sectionTitle: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', fontWeight: 700, lineHeight: '26px', paddingInline: '4px' };
export const whiteCard: CSSProperties = { backgroundColor: '#FFFFFF', border: '1px solid #EEF0F7', borderRadius: '24px', boxShadow: '#1E1E3C1F 0px 10px 24px -16px' };

// La carte douce d'Alan (dégradé lavande, ombre violette), pour Mo et les mises en avant
export const softCard: CSSProperties = {
  backgroundImage: 'linear-gradient(120deg, #EEF2FF 0%, #F3F0FF 100%)', borderRadius: '24px', boxShadow: '#5B5BF026 0px 12px 26px -16px',
};
export const link: CSSProperties = { color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 600 };
