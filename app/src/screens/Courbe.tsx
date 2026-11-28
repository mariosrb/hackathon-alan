// La courbe en grand (on touche le widget de l'accueil) : la prévision bien visible, expliquée en mots pour
// quelqu'un qui découvre son diabète. Ce que je prévois, le risque, pourquoi, et comment lire la courbe.
import { useState, type CSSProperties, type ReactNode } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';
import { glyco, type CurvePoint, type Forecast, type MealOutcome } from '../api';
import GlucoseChart from '../components/GlucoseChart';
import { usePolling } from '../hooks/usePolling';
import { isMeal, mealEmoji } from '../lib/meals';
import { hm, ms } from '../lib/time';
import { t } from '../lib/i18n';
import { ARROWS, moodOf, row, rowSub, rowTitle, sectionTitle, softCard, whiteCard } from '../lib/look';

const RANGES = [3, 6, 12];

const zoneOf = (v: number) => (v < 70 ? { label: t('Hypo', 'Low'), bg: '#FDECEE', fg: '#C23A4E' } : v > 180 ? { label: t('Hyper', 'High'), bg: '#FFF3E6', fg: '#C2621F' } : { label: t('Ta zone', 'Your range'), bg: '#EEF8F1', fg: '#2E7D46' });
const riskWord = (p: number) => (p < 0.1 ? t('très faible', 'very low') : p < 0.25 ? t('faible', 'low') : p < 0.5 ? t('possible', 'possible') : t('élevé', 'high'));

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

  const curve = ok ? fc!.curve : undefined;
  const in60 = curve?.find((p) => p.minutes === 60);
  const hypoSoon = (fc?.risk?.hypo_within_60min ?? 0) >= 0.5 || (in60 ? in60.median < 70 : false);
  const current = fc?.current;
  const nowMs = current ? ms(current.time) : Date.now();
  const mood = moodOf(fc, hypoSoon, new Date(nowMs).getHours());

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title={t('Ma glycémie', 'My glucose')} onBack={() => nav.back()} />
      <div className="hub-scroll" style={{ display: 'flex', flex: '1 1 0%', flexDirection: 'column', minHeight: 0, overflowX: 'hidden', overflowY: 'auto', paddingBottom: '40px' }}>
        <div className="rise" style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', flexShrink: 0, gap: '4px', paddingTop: '6px', ['--i' as string]: 0 } as CSSProperties}>
          <div className="mo-halo" style={{ '--aura': mood.aura, marginBottom: '10px' } as CSSProperties}>
            <Img src={IMG.moAvatar} w={64} h={64} />
          </div>
          <div style={{ alignItems: 'baseline', display: 'flex', gap: '6px' }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '56px', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: '60px' }}>{current?.glucose_mgdl ?? '—'}</div>
            <div style={{ color: '#A3A6B8', fontFamily: FONT, fontSize: '14px' }}>mg/dL</div>
          </div>
          <div style={{ alignItems: 'center', color: mood.fg, display: 'flex', fontFamily: FONT, fontSize: '18px', fontWeight: 700, gap: '7px', lineHeight: '23px', transition: 'color 0.6s' }}>
            <span style={{ backgroundColor: mood.fg, borderRadius: '999px', display: 'inline-block', height: '7px', width: '7px' }} />
            {mood.phrase} {ARROWS[fc?.trend?.arrow ?? ''] ?? ''}
          </div>
        </div>

        <div className="rise" style={{ ...whiteCard, display: 'flex', flexDirection: 'column', flexShrink: 0, gap: '10px', margin: '16px 15px 0', padding: '14px 12px 12px', ['--i' as string]: 1 } as CSSProperties}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{ backgroundColor: '#F1F1F6', borderRadius: '999px', display: 'flex', gap: '2px', padding: '3px' }}>
              {RANGES.map((h) => (
                <button key={h} className="tap" onClick={() => setHours(h)} style={{ backgroundColor: h === hours ? '#FFFFFF' : 'transparent', borderRadius: '999px', boxShadow: h === hours ? '0 1px 4px #1E1E3C22' : 'none', color: h === hours ? '#2B2B3A' : '#6B6E85', fontFamily: FONT, fontSize: '13px', fontWeight: 700, padding: '5px 14px' }}>
                  {h} h
                </button>
              ))}
            </div>
          </div>
          {glucose.data ? (
            <GlucoseChart
              variant="full"
              zoneTint={mood.tint}
              readings={glucose.data.readings}
              now={glucose.data.now}
              curve={curve}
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

        {ok && <Prevision curve={fc!.curve!} idx={2} />}
        {ok && <Why fc={fc!} meals={mealList} idx={3} />}
        <Understand idx={4} />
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
      {item(<div style={{ backgroundColor: '#5B5BF0', borderRadius: '2px', height: '3px', width: '18px' }} />, t('Tes mesures', 'Your readings'))}
      {item(<div style={{ borderTop: '3px dashed #5B5BF0', width: '18px' }} />, t('Ce que je prévois', 'What I expect'))}
      {item(<div style={{ backgroundColor: '#5B5BF033', borderRadius: '3px', height: '10px', width: '18px' }} />, t('Où tu seras 8 fois sur 10', 'Where you’ll be 8 times out of 10'))}
    </div>
  );
}

// « 15h23, 15h54 et 16h11 »
const listOf = (xs: string[], and: string) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${and} ${xs[xs.length - 1]}`);

// Une section comme sur l'accueil : titre en gras, puis le contenu
function Section({ title, idx, children }: { title: string; idx: number; children: ReactNode }) {
  return (
    <div className="rise" style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, gap: '10px', margin: '24px 15px 0', ['--i' as string]: idx } as CSSProperties}>
      <div style={sectionTitle}>{title}</div>
      {children}
    </div>
  );
}

const zonePill = (z: { label: string; bg: string; fg: string }, width?: string) => (
  <div style={{ backgroundColor: z.bg, borderRadius: '999px', color: z.fg, flexShrink: 0, fontFamily: FONT, fontSize: '12px', fontWeight: 800, padding: '5px 10px', textAlign: 'center', width }}>{z.label}</div>
);

// « Ce que je prévois » : dans 30 min, 1 h, 2 h, une ligne chacun, avec la fourchette et la zone
function Prevision({ curve, idx }: { curve: CurvePoint[]; idx: number }) {
  const at = (m: number) => curve.find((p) => p.minutes === m);
  const points = [30, 60, 120].map((m) => at(m)).filter((p): p is CurvePoint => !!p);
  return (
    <Section title={t('Ce que je prévois', 'What I expect')} idx={idx}>
      {points.map((p) => (
        <div key={p.minutes} style={{ ...row, height: 'auto', padding: '12px 16px 12px 16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, width: '72px' }}>
            <div style={{ ...rowTitle, fontSize: '16px' }}>{p.minutes < 60 ? `${p.minutes} min` : `${p.minutes / 60} h`}</div>
            <div style={{ ...rowSub, fontSize: '13px' }}>{t('vers', 'around')} {hm(p.time)}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '22px', fontWeight: 800, lineHeight: '26px' }}>~{p.median}</div>
            <div style={{ ...rowSub, fontSize: '13px' }}>{t('entre', 'between')} {p.low} {t('et', 'and')} {p.high}</div>
          </div>
          {zonePill(zoneOf(p.median))}
        </div>
      ))}
    </Section>
  );
}

// « Pourquoi » : relier la prévision à ce qui se passe (repas en digestion, tendance, risque). Mo l'explique,
// dans la carte douce d'Alan, comme sur l'accueil.
function Why({ fc, meals, idx }: { fc: Forecast; meals: MealOutcome[]; idx: number }) {
  const now = ms(fc.now ?? fc.current?.time ?? new Date().toISOString());
  const digesting = meals.filter((m) => now - ms(m.ts) < 3 * 3600_000 && now >= ms(m.ts));
  const rate = fc.trend?.rate_mgdl_per_min ?? 0;
  const lines: string[] = [];
  if (digesting.length) {
    // un seul message, même avec plusieurs repas rapprochés
    const carbs = Math.round(digesting.reduce((a, m) => a + (m.carbs ?? 0), 0));
    const names = digesting.length === 1
      ? t(`Ton ${digesting[0].label.toLowerCase()} de ${hm(digesting[0].ts)}`, `Your ${digesting[0].label.toLowerCase()} at ${hm(digesting[0].ts)}`)
      : t(`Tes repas de ${listOf(digesting.map((m) => hm(m.ts)), 'et')}`, `Your meals at ${listOf(digesting.map((m) => hm(m.ts)), 'and')}`);
    const next = digesting.map((m) => m.predicted_peak_time).filter((x): x is string => !!x && ms(x) > now).sort().at(-1);
    lines.push(t(
      `${names} (${carbs} g de glucides) ${digesting.length === 1 ? 'est' : 'sont'} en digestion : ces glucides font monter ta courbe, c’est normal.${next ? ` Pic vers ${hm(next)}, puis ça redescend.` : ''}`,
      `${names} (${carbs} g of carbs) ${digesting.length === 1 ? 'is' : 'are'} being digested: those carbs push your curve up, and that’s normal.${next ? ` Peak around ${hm(next)}, then it comes back down.` : ''}`,
    ));
  }
  if (Math.abs(rate) >= 1) lines.push(rate > 0
    ? t('Ta glycémie monte en ce moment : je prolonge ce mouvement, puis je le freine avec ce que je sais de toi.', 'Your glucose is rising right now: I extend that movement, then slow it down using what I know about you.')
    : t('Ta glycémie descend en ce moment : je suis ce mouvement de près.', 'Your glucose is dropping right now: I’m following that movement closely.'));
  else if (!digesting.length) lines.push(t('Pas de repas en cours de digestion et une courbe calme : je te vois rester stable.', 'No meal being digested and a calm curve: I expect you to stay steady.'));
  const hypo = fc.risk?.hypo_within_60min ?? 0;
  const high = fc.risk?.above_250_within_60min ?? 0;
  if (!fc.inputs?.personal_profile) lines.push(t('Je te connais depuis peu : ma fourchette est encore large. Elle se resserre chaque jour.', 'I’ve only just got to know you: my range is still wide. It narrows every day.'));
  return (
    <Section title={t('Pourquoi je vois ça', 'Why I see this')} idx={idx}>
      <div style={{ ...softCard, display: 'flex', flexDirection: 'column', gap: '10px', overflow: 'hidden', padding: '16px 18px 18px', position: 'relative' }}>
        {lines.map((l) => <div key={l} style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '21px', paddingRight: '64px' }}>{l}</div>)}
        <div style={{ display: 'flex', gap: '8px', paddingRight: '70px', paddingTop: '4px' }}>
          <Pill label={t('Hypo dans l’heure', 'Low within the hour')} value={riskWord(hypo)} warn={hypo >= 0.25} />
          <Pill label={t('Grosse hyper dans l’heure', 'Big high within the hour')} value={riskWord(high)} warn={high >= 0.25} />
        </div>
        <img src={IMG.moWave} alt="" style={{ bottom: '-14px', position: 'absolute', right: '-10px', width: '96px' }} />
      </div>
    </Section>
  );
}

function Pill({ label, value, warn }: { label: string; value: string; warn: boolean }) {
  return (
    <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px', padding: '10px 12px' }}>
      <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '12px', fontWeight: 600, lineHeight: '15px' }}>{label}</div>
      <div style={{ color: warn ? '#C2621F' : '#2E7D46', fontFamily: FONT, fontSize: '15px', fontWeight: 800 }}>{t(`Risque ${value}`, `${value.charAt(0).toUpperCase()}${value.slice(1)} risk`)}</div>
    </div>
  );
}

// Pour quelqu'un qui découvre son diabète : lire la courbe en 3 zones, une ligne chacune
function Understand({ idx }: { idx: number }) {
  const zones = [
    { z: { label: t('Hyper', 'High'), bg: '#FFF3E6', fg: '#C2621F' }, body: t('Au-dessus de 180 : trop de sucre dans le sang. Après un repas, c’est souvent normal si ça redescend en 2 à 3 h.', 'Above 180: too much sugar in your blood. After a meal, that’s often normal if it comes back down within 2 to 3 hours.') },
    { z: { label: t('Ta zone', 'Your range'), bg: '#EEF8F1', fg: '#2E7D46' }, body: t('Entre 70 et 180 : là où ton corps est bien. L’objectif, c’est d’y être la plupart du temps, pas tout le temps.', 'Between 70 and 180: where your body feels good. The goal is to be there most of the time, not all of the time.') },
    { z: { label: t('Hypo', 'Low'), bg: '#FDECEE', fg: '#C23A4E' }, body: t('Sous 70 : pas assez de sucre. Prends 15 g de sucre rapide et regarde à nouveau 15 min après.', 'Under 70: not enough sugar. Have 15 g of fast sugar and check again 15 min later.') },
  ];
  return (
    <Section title={t('Comprendre ta courbe', 'Understanding your curve')} idx={idx}>
      {zones.map(({ z, body }) => (
        <div key={z.label} style={{ ...row, alignItems: 'flex-start', height: 'auto', padding: '14px 16px 14px 14px' }}>
          {zonePill(z, '76px')}
          <div style={{ ...rowSub, color: '#3A3C4E', fontSize: '14px', lineHeight: '20px' }}>{body}</div>
        </div>
      ))}
    </Section>
  );
}
