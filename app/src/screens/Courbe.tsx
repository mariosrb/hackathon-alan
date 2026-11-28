// La courbe en grand (on touche le widget de l'accueil) : la prévision bien visible, expliquée en mots pour
// quelqu'un qui découvre son diabète. Ce que je prévois, le risque, pourquoi, et comment lire la courbe.
import { useState, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';
import { glyco, type CurvePoint, type Forecast, type MealOutcome } from '../api';
import GlucoseChart from '../components/GlucoseChart';
import { usePolling } from '../hooks/usePolling';
import { isMeal, mealEmoji } from '../lib/meals';
import { hm, ms } from '../lib/time';

const card: CSSProperties = { backgroundColor: '#FAFAFE', border: '1px solid #EEF0F7', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' };
const h2: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '17px', fontWeight: 800, lineHeight: '22px' };
const text: CSSProperties = { color: '#3A3C4E', fontFamily: FONT, fontSize: '15px', lineHeight: '22px' };
const RANGES = [3, 6, 12];

const zoneOf = (v: number) => (v < 70 ? { label: 'Hypo', bg: '#FDECEE', fg: '#C23A4E' } : v > 180 ? { label: 'Hyper', bg: '#FFF3E6', fg: '#C2621F' } : { label: 'Ta zone', bg: '#EEF8F1', fg: '#2E7D46' });
const riskWord = (p: number) => (p < 0.1 ? 'très faible' : p < 0.25 ? 'faible' : p < 0.5 ? 'possible' : 'élevé');

export default function Courbe({ nav }: ScreenProps) {
  const userId = nav.state.connection?.userId;
  const demo = nav.state.connection?.mode === 'demo';
  const [hours, setHours] = useState(3);
  const status = usePolling(() => (userId ? glyco.status(userId) : null), demo ? 4000 : 20000, userId);
  const glucose = usePolling(() => (userId ? glyco.glucose(userId, hours) : null), demo ? 4000 : 20000, `${userId}-${hours}`);
  const meals = usePolling(() => (userId ? glyco.meals(userId, 12) : null), 30000, userId);
  const fc: Forecast | undefined = (status.data ?? nav.state.status)?.forecast;
  const ok = fc?.status === 'ok' && !!fc.curve?.length;
  const mealList = (meals.data ?? []).filter(isMeal);

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title="Ma glycémie" onBack={() => nav.back()} />
      <div className="hub-scroll" style={{ display: 'flex', flex: '1 1 0%', flexDirection: 'column', gap: '12px', minHeight: 0, overflowY: 'auto', padding: '4px 15px 40px' }}>
        <div className="rise" style={{ ...card, gap: '10px', padding: '14px 12px 12px' }}>
          <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between', paddingInline: '4px' }}>
            <div style={{ alignItems: 'baseline', display: 'flex', gap: '6px' }}>
              <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '36px', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: '42px' }}>{fc?.current?.glucose_mgdl ?? '—'}</div>
              <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px' }}>mg/dL · {fc?.trend?.label ?? ''}</div>
            </div>
            <div style={{ backgroundColor: '#F1F1F6', borderRadius: '999px', display: 'flex', gap: '2px', padding: '3px' }}>
              {RANGES.map((h) => (
                <button key={h} className="tap" onClick={() => setHours(h)} style={{ backgroundColor: h === hours ? '#FFFFFF' : 'transparent', borderRadius: '999px', boxShadow: h === hours ? '0 1px 4px #1E1E3C22' : 'none', color: h === hours ? '#2B2B3A' : '#6B6E85', fontFamily: FONT, fontSize: '13px', fontWeight: 700, padding: '5px 10px' }}>
                  {h} h
                </button>
              ))}
            </div>
          </div>
          {glucose.data ? (
            <GlucoseChart
              readings={glucose.data.readings}
              now={glucose.data.now}
              curve={ok ? fc!.curve : undefined}
              pastHours={hours}
              width={336}
              height={290}
              meals={mealList.map((m) => ({ time: m.ts, emoji: mealEmoji(m.label) }))}
            />
          ) : (
            <div style={{ height: '290px' }} />
          )}
          <Legend />
        </div>

        {ok && <Prevision curve={fc!.curve!} idx={1} />}
        {ok && <Why fc={fc!} meals={mealList} idx={2} />}
        <Understand idx={3} />
      </div>
    </ScreenRoot>
  );
}

function Legend() {
  const item = (el: React.ReactNode, label: string) => (
    <div style={{ alignItems: 'center', display: 'flex', gap: '6px' }}>
      {el}
      <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '12px', fontWeight: 600 }}>{label}</div>
    </div>
  );
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', paddingInline: '4px' }}>
      {item(<div style={{ backgroundColor: '#5B5BF0', borderRadius: '2px', height: '3px', width: '18px' }} />, 'Tes mesures')}
      {item(<div style={{ borderTop: '3px dashed #5B5BF0', width: '18px' }} />, 'Ce que je prévois')}
      {item(<div style={{ backgroundColor: '#5B5BF033', borderRadius: '3px', height: '10px', width: '18px' }} />, 'Où tu seras 8 fois sur 10')}
    </div>
  );
}

// « Ce que je prévois » : dans 30 min, 1 h, 2 h, avec la fourchette et la zone
function Prevision({ curve, idx }: { curve: CurvePoint[]; idx: number }) {
  const at = (m: number) => curve.find((p) => p.minutes === m);
  const rows = [30, 60, 120].map((m) => at(m)).filter((p): p is CurvePoint => !!p);
  return (
    <div className="rise" style={{ ...card, ['--i' as string]: idx } as CSSProperties}>
      <div style={h2}>Ce que je prévois</div>
      {rows.map((p) => {
        const z = zoneOf(p.median);
        return (
          <div key={p.minutes} style={{ alignItems: 'center', display: 'flex', gap: '12px' }}>
            <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', fontWeight: 700, width: '74px' }}>{p.minutes < 60 ? `${p.minutes} min` : `${p.minutes / 60} h`}<div style={{ fontSize: '12px', fontWeight: 500 }}>vers {hm(p.time)}</div></div>
            <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
              <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '22px', fontWeight: 800, lineHeight: '26px' }}>~{p.median}</div>
              <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '12px' }}>entre {p.low} et {p.high}</div>
            </div>
            <div style={{ backgroundColor: z.bg, borderRadius: '999px', color: z.fg, fontFamily: FONT, fontSize: '12px', fontWeight: 800, padding: '5px 10px' }}>{z.label}</div>
          </div>
        );
      })}
    </div>
  );
}

// « Pourquoi » : relier la prévision à ce qui se passe (repas en digestion, tendance, risque)
function Why({ fc, meals, idx }: { fc: Forecast; meals: MealOutcome[]; idx: number }) {
  const now = ms(fc.now ?? fc.current?.time ?? new Date().toISOString());
  const digesting = meals.filter((m) => now - ms(m.ts) < 3 * 3600_000 && now >= ms(m.ts));
  const rate = fc.trend?.rate_mgdl_per_min ?? 0;
  const lines: string[] = [];
  if (digesting.length) {
    // un seul message, même avec plusieurs repas rapprochés
    const carbs = Math.round(digesting.reduce((a, m) => a + (m.carbs ?? 0), 0));
    const names = digesting.length === 1 ? `Ton ${digesting[0].label.toLowerCase()} de ${hm(digesting[0].ts)}` : `Tes repas de ${digesting.map((m) => hm(m.ts)).join(' et ')}`;
    const next = digesting.map((m) => m.predicted_peak_time).filter((t): t is string => !!t && ms(t) > now).sort().at(-1);
    lines.push(`${names} (${carbs} g de glucides) ${digesting.length === 1 ? 'est' : 'sont'} en digestion : ces glucides font monter ta courbe, c’est normal.${next ? ` Pic vers ${hm(next)}, puis ça redescend.` : ''}`);
  }
  if (Math.abs(rate) >= 1) lines.push(rate > 0 ? 'Ta glycémie monte en ce moment : je prolonge ce mouvement, puis je le freine avec ce que je sais de toi.' : 'Ta glycémie descend en ce moment : je suis ce mouvement de près.');
  else if (!digesting.length) lines.push('Pas de repas en cours de digestion et une courbe calme : je te vois rester stable.');
  const hypo = fc.risk?.hypo_within_60min ?? 0;
  const high = fc.risk?.above_250_within_60min ?? 0;
  if (!fc.inputs?.personal_profile) lines.push('Je te connais depuis peu : ma fourchette est encore large. Elle se resserre chaque jour.');
  return (
    <div className="rise" style={{ ...card, ['--i' as string]: idx } as CSSProperties}>
      <div style={{ alignItems: 'center', display: 'flex', gap: '8px' }}>
        <Img src={IMG.moAvatar} w={28} h={28} />
        <div style={h2}>Pourquoi je vois ça</div>
      </div>
      {lines.map((l) => <div key={l} style={text}>{l}</div>)}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Pill label="Hypo dans l’heure" value={riskWord(hypo)} warn={hypo >= 0.25} />
        <Pill label="Grosse hyper dans l’heure" value={riskWord(high)} warn={high >= 0.25} />
      </div>
    </div>
  );
}

function Pill({ label, value, warn }: { label: string; value: string; warn: boolean }) {
  return (
    <div style={{ backgroundColor: warn ? '#FFF3E6' : '#FFFFFF', borderRadius: '16px', display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, padding: '10px 12px' }}>
      <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '12px', fontWeight: 600 }}>{label}</div>
      <div style={{ color: warn ? '#C2621F' : '#2E7D46', fontFamily: FONT, fontSize: '16px', fontWeight: 800 }}>Risque {value}</div>
    </div>
  );
}

// Pour quelqu'un qui découvre son diabète : lire la courbe en 3 zones
function Understand({ idx }: { idx: number }) {
  const row = (bg: string, fg: string, title: string, body: string) => (
    <div style={{ alignItems: 'start', display: 'flex', gap: '12px' }}>
      <div style={{ backgroundColor: bg, borderRadius: '10px', color: fg, flexShrink: 0, fontFamily: FONT, fontSize: '12px', fontWeight: 800, padding: '6px 8px', textAlign: 'center', width: '74px' }}>{title}</div>
      <div style={{ ...text, fontSize: '14px', lineHeight: '20px' }}>{body}</div>
    </div>
  );
  return (
    <div className="rise" style={{ ...card, ['--i' as string]: idx } as CSSProperties}>
      <div style={h2}>Comprendre ta courbe</div>
      {row('#FFF3E6', '#C2621F', 'Hyper', 'Au-dessus de 180 : trop de sucre dans le sang. Après un repas, c’est souvent normal si ça redescend en 2 à 3 h.')}
      {row('#EEF8F1', '#2E7D46', 'Ta zone', 'Entre 70 et 180 : là où ton corps est bien. L’objectif, c’est d’y être la plupart du temps, pas tout le temps.')}
      {row('#FDECEE', '#C23A4E', 'Hypo', 'Sous 70 : pas assez de sucre. Prends 15 g de sucre rapide et regarde à nouveau 15 min après.')}
    </div>
  );
}
