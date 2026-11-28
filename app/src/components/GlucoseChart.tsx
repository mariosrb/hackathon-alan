// Courbe de glycémie : mesures passées (trait plein), prévision (pointillés + bande 80 %), zone cible
// 70-180 en fond, repas et repères numérotés. Même style que les courbes dessinées des maquettes.
import type { CurvePoint, Reading } from '../api';
import { ms } from '../lib/time';

type Props = {
  readings: Reading[];
  now: string;
  curve?: CurvePoint[];
  pastHours?: number;
  futureMinutes?: number;
  meals?: { time: string; emoji: string }[];
  marks?: { time: string; label: string }[]; // repères numérotés (1, 2…) posés sur la courbe
  width?: number;
  height?: number;
  showFutureLabel?: boolean;
};

const VIOLET = '#5B5BF0';

export default function GlucoseChart({
  readings, now, curve, pastHours = 3, futureMinutes = 120, meals = [], marks = [], width = 326, height = 104, showFutureLabel = true,
}: Props) {
  const tNow = ms(now);
  const t0 = tNow - pastHours * 3600_000;
  const t1 = tNow + (curve?.length ? futureMinutes : 0) * 60_000;
  const past = readings.filter((r) => ms(r.time) >= t0 && ms(r.time) <= tNow);
  const future = (curve ?? []).filter((p) => ms(p.time) <= t1 + 60_000);

  const values = [...past.map((r) => r.glucose_mgdl), ...future.flatMap((p) => [p.low, p.high])];
  const yMin = 40;
  const yMax = Math.max(220, ...values.map((v) => v + 15));
  const top = 6;
  const bottom = height - 20;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * width;
  const y = (v: number) => bottom - ((Math.min(Math.max(v, yMin), yMax) - yMin) / (yMax - yMin)) * (bottom - top);
  const line = (pts: [number, number][]) => pts.map(([px, py], k) => `${k ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');

  // valeur de la courbe à un instant : mesure la plus proche
  const valueAt = (t: number) => {
    let best = past[0];
    for (const r of past) if (Math.abs(ms(r.time) - t) < Math.abs(ms(best.time) - t)) best = r;
    return best?.glucose_mgdl;
  };

  if (!past.length) {
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'inline-block', flexShrink: 0 }}>
        <rect x="0" y={y(180)} width={width} height={y(70) - y(180)} rx="8" fill="#EEEEFE" />
        <text x={width / 2} y={y(125) + 4} textAnchor="middle" fontFamily="Nunito Sans Variable" fontSize="12" fill="#8A8DA8">En attente des premières mesures…</text>
      </svg>
    );
  }

  const last = past[past.length - 1];
  const pastPath = line(past.map((r) => [x(ms(r.time)), y(r.glucose_mgdl)]));
  const fut = future.length ? [{ time: last.time, median: last.glucose_mgdl, low: last.glucose_mgdl, high: last.glucose_mgdl }, ...future.slice(1)] : [];
  const futPath = fut.length ? line(fut.map((p) => [x(ms(p.time)), y(p.median)])) : '';
  const band = fut.length
    ? `${line(fut.map((p) => [x(ms(p.time)), y(p.high)]))} ${fut.slice().reverse().map((p) => `L${x(ms(p.time)).toFixed(1)} ${y(p.low).toFixed(1)}`).join(' ')} Z`
    : '';

  // par ordre de priorité ; on saute un repère trop proche d'un autre déjà posé (sinon les heures se chevauchent)
  const wanted: { t: number; anchor: 'start' | 'middle' | 'end'; label?: string }[] = [
    { t: tNow, anchor: fut.length ? 'middle' : 'end', label: 'Maintenant' },
    ...(fut.length && showFutureLabel ? [{ t: t1, anchor: 'end' as const }] : []),
    { t: t0, anchor: 'start' },
    { t: t0 + (tNow - t0) / 2, anchor: 'middle' },
  ];
  const ticks = wanted.reduce<typeof wanted>((kept, tk) => (kept.some((k) => Math.abs(x(k.t) - x(tk.t)) < 62) ? kept : [...kept, tk]), []);
  const label = (t: number) => {
    const d = new Date(t);
    return `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''}`;
  };

  return (
    <svg className="draw" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'inline-block', flexShrink: 0, overflow: 'visible' }}>
      <rect x="0" y={y(180)} width={width} height={Math.max(0, y(70) - y(180))} rx="8" fill="#EEEEFE" />
      {band && <path d={band} fill={VIOLET} style={{ opacity: 0.14 }} />}
      <path className="main" pathLength={700} d={pastPath} fill="none" stroke={VIOLET} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {futPath && <path d={futPath} fill="none" stroke={VIOLET} strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6" />}
      {meals
        .filter((m) => ms(m.time) >= t0 && ms(m.time) <= tNow)
        .map((m) => {
          const v = valueAt(ms(m.time));
          if (v === undefined) return null;
          return (
            <g key={m.time}>
              <circle cx={x(ms(m.time))} cy={y(v)} r="11" fill={VIOLET} stroke="#FFFFFF" strokeWidth="2" />
              <text x={x(ms(m.time))} y={y(v) + 4} textAnchor="middle" fontSize="11">{m.emoji}</text>
            </g>
          );
        })}
      {marks.map((m) => {
        const v = valueAt(ms(m.time));
        if (v === undefined) return null;
        return (
          <g key={m.label}>
            <circle cx={x(ms(m.time))} cy={y(v)} r="11" fill={VIOLET} />
            <text x={x(ms(m.time))} y={y(v) + 4.5} textAnchor="middle" fontFamily="Nunito Sans Variable" fontSize="12" fontWeight="800" fill="#FFFFFF">{m.label}</text>
          </g>
        );
      })}
      <circle cx={x(ms(last.time))} cy={y(last.glucose_mgdl)} r="6" fill={VIOLET} stroke="#FFFFFF" strokeWidth="3" />
      {ticks.map((tk) => (
        <text key={tk.t} x={x(tk.t)} y={height - 4} textAnchor={tk.anchor} fontFamily="Nunito Sans Variable" fontSize="11"
          fontWeight={tk.label ? 700 : 400} fill={tk.label ? '#2B2B3A' : '#8A8DA8'}>
          {tk.label && fut.length ? tk.label : label(tk.t)}
        </text>
      ))}
    </svg>
  );
}
