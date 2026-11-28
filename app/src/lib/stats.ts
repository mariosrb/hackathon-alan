// Bilan de la journée à partir des mesures du capteur. Seuils du consensus international sur le temps
// dans la cible (Battelino 2019) : zone 70-180 mg/dL, objectif plus de 70 % du temps.
import type { Reading } from '../api';
import { ms, sameDay, toDate } from './time';

export const LOW = 70;
export const HIGH = 180;
const GAP_MS = 20 * 60_000; // au-delà, on ne compte pas le temps entre deux mesures (capteur décroché)

export type DaySummary = {
  readings: number;
  minutes: number; // temps couvert par le capteur
  inRangePct: number;
  lowPct: number;
  highPct: number;
  inRangeMinutes: number;
  mean: number;
  min: Reading;
  max: Reading;
  lows: number; // épisodes sous 70 (au moins 15 min)
};

// Mesures du même jour que `now` (heure locale de la personne).
export const todayOnly = (readings: Reading[], now: string) => readings.filter((r) => sameDay(toDate(r.time), toDate(now)));

export function summarize(readings: Reading[]): DaySummary | null {
  if (readings.length < 3) return null;
  let low = 0, inRange = 0, high = 0, weighted = 0;
  // chaque mesure vaut le temps jusqu'à la suivante (la dernière : 5 min)
  readings.forEach((r, k) => {
    const next = readings[k + 1];
    const dt = next ? Math.min(ms(next.time) - ms(r.time), GAP_MS) : 5 * 60_000;
    const g = r.glucose_mgdl;
    if (g < LOW) low += dt; else if (g > HIGH) high += dt; else inRange += dt;
    weighted += g * dt;
  });
  const total = low + inRange + high;
  const pct = (x: number) => Math.round((100 * x) / total);
  const min = readings.reduce((a, b) => (b.glucose_mgdl < a.glucose_mgdl ? b : a));
  const max = readings.reduce((a, b) => (b.glucose_mgdl > a.glucose_mgdl ? b : a));
  return {
    readings: readings.length,
    minutes: Math.round(total / 60_000),
    inRangePct: pct(inRange),
    lowPct: pct(low),
    highPct: Math.max(0, 100 - pct(inRange) - pct(low)),
    inRangeMinutes: Math.round(inRange / 60_000),
    mean: Math.round(weighted / total),
    min,
    max,
    lows: countLows(readings),
  };
}

function countLows(readings: Reading[]): number {
  let count = 0, start: number | null = null;
  for (const r of readings) {
    if (r.glucose_mgdl < LOW) {
      start ??= ms(r.time);
    } else if (start !== null) {
      if (ms(r.time) - start >= 15 * 60_000) count++;
      start = null;
    }
  }
  if (start !== null && ms(readings[readings.length - 1].time) - start >= 15 * 60_000) count++;
  return count;
}

// « 3 h 20 », « 45 min »
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

// Une phrase de Mo sur la journée : encourageante, jamais culpabilisante.
export function dayMessage(s: DaySummary): string {
  if (s.minutes < 90) return 'La journée commence, je compléterai ton bilan au fil des heures.';
  if (s.lows > 0) return `Tu as eu ${s.lows === 1 ? 'une hypo' : `${s.lows} hypos`} aujourd’hui. Tu as bien réagi en remontant, je garde un œil sur la suite.`;
  if (s.inRangePct >= 70) return 'Plus de 70 % du temps dans ta zone : c’est exactement l’objectif. Bravo.';
  if (s.inRangePct >= 50) return 'Une bonne partie de la journée dans ta zone. Les pics après les repas, on les apprivoise ensemble.';
  return 'Journée plus haute que d’habitude, ça arrive à tout le monde. Regarde tes repas avec moi pour comprendre.';
}
