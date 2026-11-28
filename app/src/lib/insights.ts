// Phrases simples tirées des mesures, pour expliquer une courbe (règle produit : jamais une courbe sans
// explication). Plages : cible 70-180 mg/dL.
import type { Reading } from '../api';
import { hm, ms } from './time';

export type Insight = { time: string; bold: string; text: string };

export function explainRecent(readings: Reading[]): Insight[] {
  if (readings.length < 3) return [];
  const out: Insight[] = [];
  const peak = readings.reduce((a, b) => (b.glucose_mgdl > a.glucose_mgdl ? b : a));
  if (peak.glucose_mgdl > 180) {
    out.push({ time: peak.time, bold: `À ${hm(peak.time)}, tu es monté·e à ${peak.glucose_mgdl}.`, text: ' C’est souvent l’effet d’un repas, ça redescend ensuite.' });
  } else {
    out.push({ time: peak.time, bold: `Ton plus haut : ${peak.glucose_mgdl} à ${hm(peak.time)},`, text: ' toujours dans ta zone.' });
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
      ? { time: last.time, bold: 'Tu es resté·e dans ta zone tout du long.', text: ' C’est exactement ce qu’on veut.' }
      : { time: inside.time, bold: `Vers ${hm(inside.time)}, tu es revenu·e dans ta zone`, text: ', et tu y es depuis. C’est exactement ce qu’on veut.' });
  } else if (g > 180) {
    out.push({ time: last.time, bold: `Tu es à ${g} en ce moment,`, text: ' un peu au-dessus de ta zone. Je surveille la suite avec toi.' });
  } else {
    out.push({ time: last.time, bold: `Tu es à ${g}, sous ta zone.`, text: ' Prends 15 g de sucre rapide et regarde à nouveau dans 15 minutes.' });
  }
  return out;
}
