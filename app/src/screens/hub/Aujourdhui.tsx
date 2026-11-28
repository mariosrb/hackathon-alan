// 13 · Mon diabète · Aujourd'hui : glycémie en direct, prévision, message de Mo, alerte du moment.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Nav } from '../../store';
import { Chevron, FONT, Img, PrimaryButton } from '../../ui';
import { IMG } from '../../data';
import { glyco, type Signal, type Status } from '../../api';
import GlucoseChart from '../../components/GlucoseChart';
import { usePolling } from '../../hooks/usePolling';
import { isMeal, mealEmoji } from '../../lib/meals';
import { hm } from '../../lib/time';
import type { MealOutcome, Story, StoryCard } from '../../api';
import { suggestedTopic } from '../../lib/guide';

const TREND_STYLE: Record<string, { bg: string; fg: string; path: string }> = {
  '↑': { bg: '#FFF1E6', fg: '#C2621F', path: 'M7 12V2M2.5 6.5L7 2l4.5 4.5' },
  '↗': { bg: '#FFF1E6', fg: '#C2621F', path: 'M3 10l7-7M5 3h5v5' },
  '→': { bg: '#EAF7EE', fg: '#2E7D46', path: 'M2 7h10M8 3l4 4-4 4' },
  '↘': { bg: '#EEF1FF', fg: '#3D4FC4', path: 'M3 4l7 7M10 6v5H5' },
  '↓': { bg: '#EEF1FF', fg: '#3D4FC4', path: 'M7 2v10M2.5 7.5L7 12l4.5-4.5' },
};
const CARD_COLOR: Record<string, string> = { urgent: '#D9475A', warning: '#5B5BF0', info: '#5B5BF0' };

export default function Aujourdhui({ nav }: { nav: Nav }) {
  const conn = nav.state.connection;
  const userId = conn?.userId;
  const every = conn?.mode === 'demo' ? 4000 : 20000; // la démo rejoue une mesure toutes les 5 s
  const status = usePolling(() => (userId ? glyco.status(userId) : null), every, userId);
  const glucose = usePolling(() => (userId ? glyco.glucose(userId, 3) : null), every, userId);
  const meals = usePolling(() => (userId ? glyco.meals(userId, 12) : null), every * 3, userId);
  // Mo raconte la journée : vite rafraîchi pendant que Claude écrit, puis toutes les 2 min
  const [storyEvery, setStoryEvery] = useState(5000);
  const story = usePolling(() => (userId ? glyco.story(userId) : null), storyEvery, userId);
  useEffect(() => { if (story.data) setStoryEvery(story.data.pending ? 5000 : 120000); }, [story.data]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const seen = useRef<Set<number> | null>(null);
  const { set, toast } = nav;

  // statut partagé avec les autres onglets (Mo, Repas) + notification quand Mo envoie un message
  useEffect(() => {
    const s: Status | undefined = status.data;
    if (!s) return;
    set({ status: s });
    const ids = new Set(s.notifications_24h.map((n) => n.id));
    if (seen.current) {
      const fresh = s.notifications_24h.find((n) => !seen.current!.has(n.id));
      if (fresh) toast(`${fresh.title} · ${fresh.message.split('.')[0]}.`);
    }
    seen.current = ids;
  }, [status.data, set, toast]);

  if (!userId) {
    return (
      <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '14px', margin: '14px 15px 0', padding: '18px', backgroundColor: '#FAFAFE', border: '1px solid #EEF0F7', borderRadius: '24px' }}>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '17px', fontWeight: 700, lineHeight: '22px' }}>Connecte ton capteur pour voir ta courbe</div>
        <PrimaryButton onClick={() => nav.go('capteur-choix')}>Connecter mon capteur</PrimaryButton>
      </div>
    );
  }

  const s = status.data ?? nav.state.status;
  const fc = s?.forecast;
  const current = fc?.current;
  const trend = TREND_STYLE[fc?.trend?.arrow ?? ''] ?? TREND_STYLE['→'];
  const signal: Signal | undefined = s?.active_signals.find((x) => !dismissed.includes(x.kind));
  const doctor = s?.doctor_suggestions.find((x) => !dismissed.includes(x.kind));
  const in60 = fc?.status === 'ok' ? fc.curve?.find((p) => p.minutes === 60) : undefined; // si l'alerte est déjà dans la carte « Maintenant »
  const mealMarks = (meals.data ?? []).filter(isMeal).map((m) => ({ time: m.ts, emoji: mealEmoji(m.label) }));

  const lastMeal = (meals.data ?? []).filter(isMeal).at(-1);
  const tip = suggestedTopic(nav.state.answers.pese, nav.state.guideRead);

  return (
    <div className="hub-scroll" style={{ flex: '1 1 0%', minHeight: 0, overflowX: 'hidden', overflowY: 'auto', paddingBottom: '120px' }}>
      {/* Courbe en direct : on la touche pour la voir en grand, avec la prévision expliquée */}
      <div
        className="rise tap"
        role="button"
        aria-label="Voir ma courbe et ma prévision en grand"
        onClick={() => nav.go('courbe')}
        style={{
          backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '24px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column',
          gap: '10px', marginLeft: '15px', marginRight: '15px', marginTop: '14px', padding: '16px', ['--i' as string]: 0,
        }}
      >
        <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ alignItems: 'baseline', display: 'flex', gap: '6px' }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '40px', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: '48px' }}>{current?.glucose_mgdl ?? '—'}</div>
            <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>mg/dL</div>
          </div>
          {fc?.trend && (
            <div style={{ alignItems: 'center', backgroundColor: trend.bg, borderRadius: '999px', display: 'flex', gap: '6px', paddingBlock: '6px', paddingInline: '12px' }}>
              <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: 'inline-block', flexShrink: 0 }}>
                <path d={trend.path} fill="none" stroke={trend.fg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <div style={{ color: trend.fg, fontFamily: FONT, fontSize: '14px', fontWeight: 700, lineHeight: '18px' }}>{capitalize(fc.trend.label)}</div>
            </div>
          )}
        </div>
        {glucose.data ? (
          <GlucoseChart readings={glucose.data.readings} now={glucose.data.now} curve={fc?.status === 'ok' ? fc.curve : undefined} meals={mealMarks} />
        ) : (
          <div style={{ height: '170px' }} />
        )}
        <div style={{ alignItems: 'center', color: '#5B5BF0', display: 'flex', fontFamily: FONT, fontSize: '13px', fontWeight: 700, gap: '4px', justifyContent: 'flex-end', marginTop: '-4px' }}>
          Voir ma prévision en grand ›
        </div>
        <div style={{ alignItems: 'start', display: 'flex', gap: '10px', paddingTop: '2px' }}>
          <Img src={IMG.moAvatar} w={30} h={30} />
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', lineHeight: '20px' }}>
            {status.error && !s ? status.error : !s ? 'Je regarde ta courbe…'
              : signal && in60 ? <>Dans une heure, je te vois vers <span style={{ fontWeight: 700 }}>{in60.median} mg/dL</span> (entre {in60.low} et {in60.high}).</>
              : s.mo.severity === 'ok' ? s.mo.message : <><span style={{ fontWeight: 700 }}>{s.mo.title}.</span> {s.mo.message}</>}
          </div>
        </div>
      </div>

      {/* Carte « Maintenant » : l'alerte du moment, s'il y en a une */}
      {signal && (
        <div
          className="rise"
          style={{
            backgroundColor: CARD_COLOR[signal.severity] ?? '#5B5BF0', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '10px', marginLeft: '15px', marginRight: '15px',
            marginTop: '12px', padding: '16px', ['--i' as string]: 1,
          }}
        >
          <div style={{ color: '#FFFFFFB3', fontFamily: FONT, fontSize: '12px', fontWeight: 800, letterSpacing: '0.08em', lineHeight: '16px', textTransform: 'uppercase' }}>Maintenant · {signal.title}</div>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '16px', fontWeight: 700, lineHeight: '22px' }}>{signal.message}</div>
          <div style={{ display: 'flex', gap: '8px', paddingTop: '4px' }}>
            <button
              className="tap"
              onClick={() => { setDismissed((d) => [...d, signal.kind]); nav.toast('C’est noté, je surveille avec toi'); }}
              style={{ backgroundColor: '#FFFFFF', borderRadius: '999px', paddingBlock: '10px', paddingInline: '18px' }}
            >
              <div style={{ color: CARD_COLOR[signal.severity] ?? '#5B5BF0', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>C’est noté</div>
            </button>
            <button className="tap" onClick={() => setDismissed((d) => [...d, signal.kind])} style={{ backgroundColor: '#FFFFFF2E', borderRadius: '999px', paddingBlock: '10px', paddingInline: '18px' }}>
              <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px' }}>Masquer</div>
            </button>
          </div>
        </div>
      )}

      {/* Suggestion de voir son médecin */}
      {doctor && (
        <div className="rise" style={{ alignItems: 'center', backgroundColor: '#FFF1E6', borderRadius: '20px', display: 'flex', gap: '10px', margin: '12px 15px 0', padding: '12px 14px', ['--i' as string]: 2 } as CSSProperties}>
          <div style={{ color: '#2B2B3A', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '19px' }}>
            <span style={{ fontWeight: 700 }}>{doctor.title}.</span> {doctor.message}
          </div>
          <button className="tap" onClick={() => setDismissed((d) => [...d, doctor.kind])} aria-label="Masquer" style={{ color: '#C2621F', fontFamily: FONT, fontSize: '18px', fontWeight: 700 }}>×</button>
        </div>
      )}

      <StoryCards story={story.data} onTopic={(id) => nav.set({ hubTab: 'parcours', guideOpen: id })} />

      {lastMeal && <LastMealCard meal={lastMeal} photo={lastMeal.details?.id ? nav.state.photos[lastMeal.details.id] : undefined} onOpen={() => nav.set({ hubTab: 'repas' })} idx={5} />}

      {/* La fiche du guide à lire aujourd'hui */}
      <button
        className="tap rise"
        onClick={() => nav.set({ hubTab: 'parcours', guideOpen: tip.id })}
        style={{ alignItems: 'center', border: '1px solid #EEF0F7', borderRadius: '20px', display: 'flex', gap: '12px', margin: '12px 15px 0', padding: '12px 14px', width: 'calc(100% - 30px)', ['--i' as string]: 6 } as CSSProperties}
      >
        <div style={{ alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '14px', display: 'flex', flexShrink: 0, fontSize: '22px', height: '44px', justifyContent: 'center', width: '44px' }}>{tip.emoji}</div>
        <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1 }}>
          <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' }}>À lire aujourd’hui · {tip.minutes} min</div>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '19px' }}>{tip.title}</div>
          <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '13px', lineHeight: '17px' }}>{tip.sub}</div>
        </div>
        <Chevron />
      </button>
    </div>
  );
}

const card: CSSProperties = {
  backgroundColor: '#FAFAFE', border: '1px solid #EEF0F7', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '10px', margin: '12px 15px 0', padding: '16px',
};
const cardTitle: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 800, lineHeight: '20px' };
const small: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '12px', fontWeight: 600, lineHeight: '16px' };

// « Mo te raconte ta journée » : des cartes douces qui expliquent à partir des données (écrites par Claude,
// ou par des règles en attendant). Pas de statistiques : le pourquoi, et la suite.
const TINTS = [
  { bg: '#FFF4EA', dot: '#FFE3C8' },
  { bg: '#F1F1FE', dot: '#E1E1FD' },
  { bg: '#EEF8F1', dot: '#D6EFDE' },
];
const typo = (t: string) => t.replace(/'/g, '’');

function StoryCards({ story, onTopic }: { story: Story | undefined; onTopic: (id: string) => void }) {
  if (!story) {
    return <div className="rise" style={{ ...card, color: '#7A7D96', fontFamily: FONT, fontSize: '14px', ['--i' as string]: 3 } as CSSProperties}>Mo regarde ta journée…</div>;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '18px 15px 0' }}>
      <div style={{ alignItems: 'center', display: 'flex', gap: '8px', paddingInline: '4px' }}>
        <Img src={IMG.moAvatar} w={26} h={26} />
        <div style={{ ...cardTitle, flexGrow: 1 }}>Mo te raconte ta journée</div>
        {story.pending && (
          <div style={{ alignItems: 'center', display: 'flex', gap: '4px' }} aria-label="Mo écrit">
            {[0, 1, 2].map((k) => <div key={k} className="wave" style={{ backgroundColor: '#B4B6E8', borderRadius: '999px', height: '5px', width: '5px', ['--i' as string]: k } as CSSProperties} />)}
          </div>
        )}
      </div>
      {story.cards.map((c: StoryCard, k) => {
        const tint = TINTS[k % TINTS.length];
        return (
          <div key={c.title + k} className="rise" style={{ backgroundColor: tint.bg, borderRadius: '24px', display: 'flex', gap: '12px', padding: '16px', ['--i' as string]: 3 + k } as CSSProperties}>
            <div style={{ alignItems: 'center', backgroundColor: tint.dot, borderRadius: '999px', display: 'flex', flexShrink: 0, fontSize: '20px', height: '40px', justifyContent: 'center', width: '40px' }}>{c.emoji}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
              <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 800, lineHeight: '21px' }}>{typo(c.title)}</div>
              <div style={{ color: '#3A3C4E', fontFamily: FONT, fontSize: '15px', lineHeight: '22px' }}>{typo(c.text)}</div>
              {c.topic && (
                <button className="tap" onClick={() => onTopic(c.topic!)} style={{ alignSelf: 'start', color: '#5B5BF0', fontFamily: FONT, fontSize: '13px', fontWeight: 700, paddingTop: '2px' }}>
                  En savoir plus ›
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Le dernier repas : glucides, pic prévu, pic réel (ou « en cours »).
function LastMealCard({ meal, photo, onOpen, idx }: { meal: MealOutcome; photo?: string; onOpen: () => void; idx: number }) {
  const predicted = meal.predicted_peak_mgdl && meal.predicted_peak_time ? `~${meal.predicted_peak_mgdl} vers ${hm(meal.predicted_peak_time)}` : null;
  const real = meal.peak_mgdl ? `${meal.peak_mgdl}${meal.peak_time ? ` à ${hm(meal.peak_time)}` : ''}` : null;
  return (
    <button className="tap rise" onClick={onOpen} style={{ ...card, alignItems: 'stretch', ['--i' as string]: idx } as CSSProperties}>
      <div style={{ alignItems: 'baseline', display: 'flex', justifyContent: 'space-between' }}>
        <div style={cardTitle}>Ton dernier repas</div>
        <div style={small}>Tous les repas ›</div>
      </div>
      <div style={{ alignItems: 'center', display: 'flex', gap: '12px' }}>
        {photo ? (
          <div style={{ backgroundImage: `url(${photo})`, backgroundPosition: '50%', backgroundSize: 'cover', borderRadius: '14px', flexShrink: 0, height: '48px', width: '48px' }} />
        ) : (
          <div style={{ alignItems: 'center', backgroundColor: '#FFF1E6', borderRadius: '14px', display: 'flex', flexShrink: 0, fontSize: '22px', height: '48px', justifyContent: 'center', width: '48px' }}>{mealEmoji(meal.label)}</div>
        )}
        <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '19px' }}>{meal.label} · {hm(meal.ts)}</div>
          <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '13px', lineHeight: '17px' }}>
            {meal.description ?? 'Repas'}{meal.carbs !== null ? ` · ${Math.round(meal.carbs)} g de glucides` : ''}
          </div>
        </div>
      </div>
      <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', lineHeight: '20px' }}>
        {meal.status === 'ok'
          ? real ? <>Ton pic : <span style={{ fontWeight: 700 }}>{real}</span>{predicted ? <> (prévu {predicted})</> : null}.</> : 'Pas de pic marqué après ce repas.'
          : predicted ? <>En cours de digestion. Je prévois un pic <span style={{ fontWeight: 700 }}>{predicted}</span>.</> : 'En cours de digestion, je surveille ta courbe.'}
      </div>
    </button>
  );
}

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
