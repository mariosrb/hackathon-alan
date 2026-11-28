// Courbe de glycémie lisible pour quelqu'un qui découvre son diabète : trois zones nommées (hyper au-dessus
// de 180, ta zone 70-180, hypo sous 70) avec leurs valeurs, les mesures passées (trait plein), la prévision
// (pointillés + bande « 8 fois sur 10 »), un trait « maintenant », les repas.
// L'échelle verticale est fixe (40-250, ou plus par paliers si besoin) : la courbe ne « bouge » pas d'un
// rafraîchissement à l'autre.
import type { CurvePoint, Reading } from '../api';
import { hm as hmIso, ms } from '../lib/time';
import { t } from '../lib/i18n';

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
  zoneLabels?: boolean; // noms des zones (Hyper, Ta zone, Hypo) dans le graphique
  // « calm » (accueil) : un seul fond doux pour ta zone, trait sombre qui ne se colore que hors zone,
  // prévision estompée, repas en petits points. Le détail reste dans la vue en grand (variant « full »).
  variant?: 'full' | 'calm';
  zoneTint?: string; // couleur du fond de ta zone en mode calm (suit l'humeur de Mo)
};

const VIOLET = '#5B5BF0';
const LOW = 70;
const HIGH = 180;
const ZONES = {
  hyper: { fill: '#FFF3E6', text: '#C2621F' },
  target: { fill: '#EEF8F1', text: '#2E7D46' },
  hypo: { fill: '#FDECEE', text: '#C23A4E' },
};
const AXIS_W = 28; // colonne des valeurs à droite

// heure locale d'un instant (ms), écrite comme le reste de l'app (13h30 / 1:30 pm)
const hm = (at: number) => {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return hmIso(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`);
};

export default function GlucoseChart({
  readings, now, curve, pastHours = 3, futureMinutes = 120, meals = [], marks = [], width = 326, height = 170, showFutureLabel = true,
  zoneLabels = true, variant = 'full', zoneTint = '#EEF8F1',
}: Props) {
  const calm = variant === 'calm';
  const tNow = ms(now);
  const t0 = tNow - pastHours * 3600_000;
  const t1 = tNow + (curve?.length ? futureMinutes : 0) * 60_000;
  const past = readings.filter((r) => ms(r.time) >= t0 && ms(r.time) <= tNow);
  const future = (curve ?? []).filter((p) => ms(p.time) <= t1 + 60_000);

  // échelle fixe, élargie par paliers seulement si la glycémie dépasse vraiment
  const peak = Math.max(0, ...past.map((r) => r.glucose_mgdl), ...future.map((p) => p.median));
  const yMax = calm ? (peak > 260 ? 320 : peak > 192 ? 260 : 200) : peak > 340 ? 400 : peak > 290 ? 350 : peak > 240 ? 300 : 250;
  const yMin = calm ? 50 : 40;
  const plotW = calm ? width : width - AXIS_W;
  const top = 8;
  const bottom = height - (calm ? 20 : 22);
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * plotW;
  const y = (v: number) => bottom - ((Math.min(Math.max(v, yMin), yMax) - yMin) / (yMax - yMin)) * (bottom - top);
  const line = (pts: [number, number][]) => pts.map(([px, py], k) => `${k ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');

  const valueAt = (t: number) => {
    let best = past[0];
    for (const r of past) if (Math.abs(ms(r.time) - t) < Math.abs(ms(best.time) - t)) best = r;
    return best?.glucose_mgdl;
  };

  const calmZone = <rect x="0" y={y(HIGH)} width={plotW} height={y(LOW) - y(HIGH)} rx="10" fill={zoneTint} />;
  const zones = calm ? calmZone : (
    <>
      <rect x="0" y={top} width={plotW} height={y(HIGH) - top} rx="10" fill={ZONES.hyper.fill} />
      <rect x="0" y={y(HIGH)} width={plotW} height={y(LOW) - y(HIGH)} fill={ZONES.target.fill} />
      <rect x="0" y={y(LOW)} width={plotW} height={bottom - y(LOW)} rx="10" fill={ZONES.hypo.fill} />
      <line x1="0" x2={plotW} y1={y(HIGH)} y2={y(HIGH)} stroke="#F0C9A0" strokeWidth="1" strokeDasharray="3 4" />
      <line x1="0" x2={plotW} y1={y(LOW)} y2={y(LOW)} stroke="#F2B8C0" strokeWidth="1" strokeDasharray="3 4" />
      {/* valeurs des limites, à droite */}
      <text x={width - 2} y={y(HIGH) + 4} textAnchor="end" fontFamily="Nunito Sans Variable" fontSize="11" fontWeight="700" fill={ZONES.hyper.text}>180</text>
      <text x={width - 2} y={y(LOW) + 4} textAnchor="end" fontFamily="Nunito Sans Variable" fontSize="11" fontWeight="700" fill={ZONES.hypo.text}>70</text>
      {zoneLabels && (
        <>
          <text x="8" y={top + 15} fontFamily="Nunito Sans Variable" fontSize="11" fontWeight="800" fill={ZONES.hyper.text}>{t('Hyper', 'High')}</text>
          <text x="8" y={y(HIGH) + 15} fontFamily="Nunito Sans Variable" fontSize="11" fontWeight="800" fill={ZONES.target.text}>{t('Ta zone', 'Your range')}</text>
          <text x="8" y={bottom - 6} fontFamily="Nunito Sans Variable" fontSize="11" fontWeight="800" fill={ZONES.hypo.text}>{t('Hypo', 'Low')}</text>
        </>
      )}
    </>
  );

  if (!past.length) {
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block', flexShrink: 0 }}>
        {zones}
        <text x={plotW / 2} y={y(125) + 4} textAnchor="middle" fontFamily="Nunito Sans Variable" fontSize="12" fill="#6B6E85">{t('En attente des premières mesures…', 'Waiting for the first readings…')}</text>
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
  const end = fut[fut.length - 1];
  const xNow = x(ms(last.time));

  // heures en bas : par ordre de priorité, sans chevauchement
  const wanted: { t: number; anchor: 'start' | 'middle' | 'end'; strong?: boolean }[] = [
    { t: ms(last.time), anchor: fut.length ? 'middle' : 'end', strong: true },
    ...(fut.length && showFutureLabel ? [{ t: t1, anchor: 'end' as const }] : []),
    { t: t0, anchor: 'start' },
    { t: t0 + (tNow - t0) / 2, anchor: 'middle' },
  ];
  const ticks = wanted.reduce<typeof wanted>((kept, tk) => (kept.some((k) => Math.abs(x(k.t) - x(tk.t)) < 62) ? kept : [...kept, tk]), []);

  if (calm) {
    const INK = '#2B2B3A';
    const colorOf = (v: number) => (v < LOW ? '#D9475A' : v > HIGH ? '#E8892F' : INK);
    const goesLow = fut.some((p) => p.median < LOW);
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}>
        {zones}
        {band && <path d={band} fill={INK} style={{ opacity: 0.06 }} />}
        {past.slice(1).map((r, k) => (
          <line key={r.time} x1={x(ms(past[k].time))} y1={y(past[k].glucose_mgdl)} x2={x(ms(r.time))} y2={y(r.glucose_mgdl)}
            stroke={colorOf(r.glucose_mgdl)} strokeWidth="3" strokeLinecap="round" />
        ))}
        {futPath && <path d={futPath} fill="none" stroke={goesLow ? '#D9475A' : INK} strokeOpacity={goesLow ? 0.7 : 0.35} strokeWidth="2.6" strokeLinecap="round" strokeDasharray="2 5" />}
        {meals
          .filter((m) => ms(m.time) >= t0 && ms(m.time) <= tNow)
          .map((m) => {
            const v = valueAt(ms(m.time));
            return v === undefined ? null : <circle key={m.time} cx={x(ms(m.time))} cy={y(v)} r="4" fill="#FFFFFF" stroke={INK} strokeWidth="1.6" />;
          })}
        <circle cx={xNow} cy={y(last.glucose_mgdl)} r="5.5" fill={colorOf(last.glucose_mgdl)} stroke="#FFFFFF" strokeWidth="2.5" />
        {ticks.map((tk) => (
          <text key={tk.t} x={x(tk.t)} y={height - 4} textAnchor={tk.anchor} fontFamily="Nunito Sans Variable" fontSize="11"
            fontWeight={tk.strong ? 700 : 500} fill={tk.strong ? INK : '#A3A6B8'}>
            {tk.strong && fut.length ? t('Maintenant', 'Now') : hm(tk.t)}
          </text>
        ))}
      </svg>
    );
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}>
      {zones}
      {/* le futur : fond légèrement grisé à droite du trait « maintenant » */}
      {fut.length > 0 && <rect x={xNow} y={top} width={plotW - xNow} height={bottom - top} fill="#5B5BF0" opacity="0.04" />}
      {fut.length > 0 && <line x1={xNow} x2={xNow} y1={top} y2={bottom} stroke="#2B2B3A" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="2 4" />}
      {band && <path d={band} fill={VIOLET} style={{ opacity: 0.16 }} />}
      <path d={pastPath} fill="none" stroke={VIOLET} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {futPath && <path d={futPath} fill="none" stroke={VIOLET} strokeWidth="3" strokeLinecap="round" strokeDasharray="5 6" />}
      {end && showFutureLabel && (
        <g>
          <circle cx={x(ms(end.time))} cy={y(end.median)} r="4.5" fill="#FFFFFF" stroke={VIOLET} strokeWidth="2.5" />
          <text x={x(ms(end.time)) - 8} y={y(end.median) - 10} textAnchor="end" fontFamily="Nunito Sans Variable" fontSize="11" fontWeight="800" fill={VIOLET}>~{end.median}</text>
        </g>
      )}
      {meals
        .filter((m) => ms(m.time) >= t0 && ms(m.time) <= tNow)
        .map((m) => {
          const v = valueAt(ms(m.time));
          if (v === undefined) return null;
          return (
            <g key={m.time}>
              <circle cx={x(ms(m.time))} cy={y(v)} r="11" fill="#FFFFFF" stroke={VIOLET} strokeWidth="2" />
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
      <circle cx={xNow} cy={y(last.glucose_mgdl)} r="6.5" fill={VIOLET} stroke="#FFFFFF" strokeWidth="3" />
      {ticks.map((tk) => (
        <text key={tk.t} x={x(tk.t)} y={height - 5} textAnchor={tk.anchor} fontFamily="Nunito Sans Variable" fontSize="11"
          fontWeight={tk.strong ? 800 : 500} fill={tk.strong ? '#2B2B3A' : '#8A8DA8'}>
          {tk.strong && fut.length ? t('Maintenant', 'Now') : hm(tk.t)}
        </text>
      ))}
    </svg>
  );
}
