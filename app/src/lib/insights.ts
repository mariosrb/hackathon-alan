// Phrases simples tirées des mesures, pour expliquer une courbe (règle produit : jamais une courbe sans
// explication). Plages : cible 70-180 mg/dL.
import type { Reading } from '../api';
import { hm, ms } from './time';
import { t } from './i18n';

export type Insight = { time: string; bold: string; text: string };

export function explainRecent(readings: Reading[]): Insight[] {
  if (readings.length < 3) return [];
  const out: Insight[] = [];
  const peak = readings.reduce((a, b) => (b.glucose_mgdl > a.glucose_mgdl ? b : a));
  if (peak.glucose_mgdl > 180) {
    out.push({ time: peak.time, bold: t(`À ${hm(peak.time)}, tu es monté·e à ${peak.glucose_mgdl}.`, `At ${hm(peak.time)}, you went up to ${peak.glucose_mgdl}.`), text: t(' C’est souvent l’effet d’un repas, ça redescend ensuite.', ' That’s often a meal’s doing, and it comes back down after.') });
  } else {
    out.push({ time: peak.time, bold: t(`Ton plus haut : ${peak.glucose_mgdl} à ${hm(peak.time)},`, `Your highest: ${peak.glucose_mgdl} at ${hm(peak.time)},`), text: t(' toujours dans ta zone.', ' still in your range.') });
  }
  const last = readings[readings.length - 1];
  const g = last.glucose_mgdl;
  if (g >= 70 && g <= 180) {
    // depuis quand dans la zone ?
    let since = readings[0];
    for (const r of readings) if (r.glucose_mgdl < 70 || r.glucose_mgdl > 180) since = r;
    const inside = readings.find((r) => ms(r.time) > ms(since.time)) ?? readings[0];
    const always = since === readings[0] && readings[0].glucose_mgdl >= 70 && readings[0].glucose_mgdl <= 180;
    out.push(always
      ? { time: last.time, bold: t('Tu es resté·e dans ta zone tout du long.', 'You stayed in your range the whole time.'), text: t(' C’est exactement ce qu’on veut.', ' That’s exactly what we want.') }
      : { time: inside.time, bold: t(`Vers ${hm(inside.time)}, tu es revenu·e dans ta zone`, `Around ${hm(inside.time)}, you came back into your range`), text: t(', et tu y es depuis. C’est exactement ce qu’on veut.', ', and you’ve been there since. That’s exactly what we want.') });
  } else if (g > 180) {
    out.push({ time: last.time, bold: t(`Tu es à ${g} en ce moment,`, `You’re at ${g} right now,`), text: t(' un peu au-dessus de ta zone. Je surveille la suite avec toi.', ' a little above your range. I’ll keep watching with you.') });
  } else {
    out.push({ time: last.time, bold: t(`Tu es à ${g}, sous ta zone.`, `You’re at ${g}, below your range.`), text: t(' Prends 15 g de sucre rapide et regarde à nouveau dans 15 minutes.', ' Have 15 g of fast sugar and check again in 15 minutes.') });
  }
  return out;
}
