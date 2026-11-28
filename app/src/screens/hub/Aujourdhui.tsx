// 13 · Mon diabète · Aujourd'hui. Calme et épuré : Mo (son halo change de couleur selon la situation) dit
// une phrase, le chiffre est toujours accompagné de mots, la courbe reste sobre, puis un seul bloc :
// ce qui compte maintenant, sinon la fiche du guide du jour. Le détail est à un toucher.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Nav } from '../../store';
import { Chevron, FONT, Img, PrimaryButton } from '../../ui';
import { IMG } from '../../data';
import { glyco, type Signal, type Status } from '../../api';
import GlucoseChart from '../../components/GlucoseChart';
import { usePolling } from '../../hooks/usePolling';
import { isMeal } from '../../lib/meals';
import { hm, ms } from '../../lib/time';
import type { Forecast, MealOutcome } from '../../api';
import { suggestedTopic } from '../../lib/guide';

// L'humeur de l'accueil : la couleur du halo de Mo, du fond de ta zone et de la phrase sous le chiffre.
// Mêmes couleurs que le reste de l'app (vert de ta zone, orange des montées, rose des hypos, violet Alan).
type Mood = { aura: string; tint: string; fg: string; phrase: string };
const MOODS = {
  calme: { aura: '#9FDDB3', tint: '#EAF7EE', fg: '#2E7D46' },
  monte: { aura: '#FFC896', tint: '#FFF1E6', fg: '#C2621F' },
  hypo: { aura: '#FFAFBC', tint: '#FDECEE', fg: '#C23A4E' },
  nuit: { aura: '#C7C7FF', tint: '#F1F1FE', fg: '#5B5BF0' },
};
const ARROWS: Record<string, string> = { '↑': '↑', '↗': '↗', '→': '→', '↘': '↘', '↓': '↓' };

function moodOf(fc: Forecast | undefined, hypoSoon: boolean, hour: number): Mood {
  const g = fc?.current?.glucose_mgdl;
  const arrow = fc?.trend?.arrow ?? '→';
  if (g === undefined) return { ...MOODS.calme, phrase: 'Je regarde ta courbe…' };
  if (g < 70) return { ...MOODS.hypo, phrase: 'Sous ta zone' };
  if (hypoSoon) return { ...MOODS.hypo, phrase: 'Ça descend' };
  if (g > 180) return { ...MOODS.monte, phrase: 'Au-dessus de ta zone' };
  if (arrow === '↗' || arrow === '↑') return { ...MOODS.monte, phrase: 'Ça monte doucement' };
  if (hour >= 22 || hour < 6) return { ...MOODS.nuit, phrase: 'Nuit tranquille' };
  if (arrow === '↘' || arrow === '↓') return { ...MOODS.calme, phrase: 'Dans ta zone, ça descend doucement' };
  return { ...MOODS.calme, phrase: 'Tu es dans ta zone' };
}

const typo = (t: string) => t.replace(/'/g, '’');

// Pour chaque alerte : une phrase courte et douce pour Mo, et une seule action dans « Maintenant ».
// Le texte complet du backend reste le repli pour les autres alertes.
const ALERTS: Record<string, { mo: string; action: string }> = {
  very_low: { mo: 'Tu es très bas. Prends du sucre tout de suite, je reste avec toi.', action: '15 g de sucre rapide maintenant. Si tu te sens mal, appelle quelqu’un.' },
  low: { mo: 'Tu es sous 70. Prends 15 g de sucre rapide, je reste avec toi.', action: '15 g de sucre rapide, puis on regarde à nouveau dans 15 min.' },
  hypo_risk: { mo: 'Je te vois descendre. Garde un sucre à portée de main, je surveille avec toi.', action: 'Garde 15 g de sucre à portée de main. On regarde à nouveau dans 15 min.' },
  rapid_fall: { mo: 'Ta glycémie descend vite. Pas de panique, je garde un œil dessus.', action: 'Garde un sucre à portée de main.' },
  high_coming: { mo: 'Ça monte un peu fort. Un verre d’eau et quelques pas peuvent aider.', action: 'Je te préviens quand ça redescend.' },
  high_persistent: { mo: 'Tu es haut depuis un moment. Ça arrive, on regarde ensemble ce qui peut l’expliquer.', action: 'Si ça dure, parles-en à ton médecin.' },
};
// Les blocs sous la courbe gardent les couleurs fixes de l'app : seul le haut (Mo, chiffre, courbe) suit l'humeur
const fixedCard: CSSProperties = { backgroundColor: '#FAFAFE', border: '1px solid #EEF0F7', borderRadius: '20px', display: 'flex', padding: '14px 16px' };
const sectionLabel: CSSProperties = { color: '#8A8DA8', fontFamily: FONT, fontSize: '12px', fontWeight: 800, letterSpacing: '0.08em', lineHeight: '16px', textTransform: 'uppercase' };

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
  const signal: Signal | undefined = s?.active_signals.find((x) => !dismissed.includes(x.kind));
  const doctor = s?.doctor_suggestions.find((x) => !dismissed.includes(x.kind));
  const curve = fc?.status === 'ok' ? fc.curve : undefined;
  const in60 = curve?.find((p) => p.minutes === 60);
  const hypoSoon = (fc?.risk?.hypo_within_60min ?? 0) >= 0.5 || (in60 ? in60.median < 70 : false) || signal?.kind.includes('hypo') === true;
  const nowMs = current ? ms(current.time) : Date.now();
  const mood = moodOf(fc, hypoSoon, new Date(nowMs).getHours());
  const mealList = (meals.data ?? []).filter(isMeal);
  // un repas encore en digestion, dont le pic prévu est devant nous
  const digesting: MealOutcome | undefined = mealList
    .filter((m) => m.status === 'en-cours' && m.predicted_peak_time && ms(m.predicted_peak_time) > nowMs)
    .at(-1);
  const tip = suggestedTopic(nav.state.answers.pese, nav.state.guideRead);
  // une seule phrase de Mo : l'alerte du moment, sinon la cause → l'effet écrit par Claude, sinon le statut
  const moSays = status.error && !s ? status.error
    : !s ? 'Je regarde ta courbe…'
    : signal ? ALERTS[signal.kind]?.mo ?? `${typo(signal.title)}.`
    : typo(story.data?.cards[0]?.text ?? s.mo.message);
  const hasNow = !!signal || !!digesting;

  return (
    <div className="hub-scroll" style={{ flex: '1 1 0%', minHeight: 0, overflowX: 'hidden', overflowY: 'auto', paddingBottom: '120px' }}>
      <div
        className="rise"
        style={{
          backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '24px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column',
          gap: '14px', marginLeft: '15px', marginRight: '15px', marginTop: '14px', padding: '16px', ['--i' as string]: 0,
        }}
      >
        {/* Mo, son halo à la couleur du moment, et sa phrase. On le touche pour lui parler. */}
        <button className="tap" onClick={() => nav.set({ hubTab: 'mo' })} aria-label="Parler à Mo" style={{ alignItems: 'center', display: 'flex', gap: '14px', textAlign: 'left' }}>
          <div className="mo-halo" style={{ '--aura': mood.aura } as CSSProperties}>
            <Img src={IMG.moAvatar} w={68} h={68} />
          </div>
          <div style={{ backgroundColor: mood.tint, borderRadius: '18px 18px 18px 6px', color: '#2B2B3A', fontFamily: FONT, fontSize: '13.5px', lineHeight: '19px', padding: '9px 12px', transition: 'background-color 0.6s' }}>
            {moSays}
          </div>
        </button>

        {/* Le chiffre, jamais seul : une phrase en mots dit ce qu'il veut dire */}
        <button className="tap" onClick={() => nav.go('courbe')} aria-label="Voir ma courbe et ma prévision en grand" style={{ display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'left' }}>
          <div>
            <div style={{ alignItems: 'baseline', display: 'flex', gap: '6px' }}>
              <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '60px', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: '64px' }}>{current?.glucose_mgdl ?? '—'}</div>
              <div style={{ color: '#A3A6B8', fontFamily: FONT, fontSize: '13px' }}>mg/dL</div>
            </div>
            <div style={{ alignItems: 'center', color: mood.fg, display: 'flex', fontFamily: FONT, fontSize: '18px', fontWeight: 700, gap: '7px', lineHeight: '23px', transition: 'color 0.6s' }}>
              <span style={{ backgroundColor: mood.fg, borderRadius: '999px', display: 'inline-block', height: '7px', width: '7px' }} />
              {mood.phrase} {ARROWS[fc?.trend?.arrow ?? ''] ?? ''}
            </div>
          </div>
          {glucose.data ? (
            <GlucoseChart variant="calm" zoneTint={mood.tint} readings={glucose.data.readings} now={glucose.data.now} curve={curve} height={160}
              meals={mealList.map((m) => ({ time: m.ts, emoji: '' }))} />
          ) : (
            <div style={{ height: '160px' }} />
          )}
        </button>
      </div>

      {/* Un seul bloc ensuite : ce qui compte maintenant… */}
      {hasNow && (
        <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '8px', margin: '20px 15px 0', ['--i' as string]: 1 } as CSSProperties}>
          <div style={{ ...sectionLabel, paddingInline: '4px' }}>Maintenant</div>
          {signal ? (
            <div style={{ ...fixedCard, flexDirection: 'column', gap: '6px' }}>
              <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 800, lineHeight: '21px' }}>{typo(signal.title)}</div>
              <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', lineHeight: '20px' }}>{typo(ALERTS[signal.kind]?.action ?? signal.message)}</div>
              <div style={{ display: 'flex', gap: '8px', paddingTop: '6px' }}>
                <button className="tap" onClick={() => { setDismissed((d) => [...d, signal.kind]); nav.toast('C’est noté, je surveille avec toi'); }}
                  style={{ backgroundColor: '#5B5BF0', borderRadius: '999px', color: '#FFFFFF', fontFamily: FONT, fontSize: '14px', fontWeight: 700, padding: '8px 16px' }}>
                  C’est noté
                </button>
                <button className="tap" onClick={() => setDismissed((d) => [...d, signal.kind])} style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 600, padding: '8px 6px' }}>
                  Masquer
                </button>
              </div>
            </div>
          ) : digesting && (
            <button className="tap" onClick={() => nav.set({ hubTab: 'repas' })} style={{ ...fixedCard, alignItems: 'center', gap: '10px', textAlign: 'left' }}>
              <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
                <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 800, lineHeight: '21px' }}>Repas en digestion</div>
                <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', lineHeight: '20px' }}>
                  Pic prévu vers {hm(digesting.predicted_peak_time!)}{digesting.predicted_peak_mgdl ? `, autour de ${digesting.predicted_peak_mgdl}` : ''}. C’est normal, puis ça redescend.
                </div>
              </div>
              <Chevron />
            </button>
          )}
        </div>
      )}

      {/* Suggestion de voir son médecin (rare) */}
      {doctor && (
        <div className="rise" style={{ alignItems: 'center', backgroundColor: '#FFF1E6', borderRadius: '20px', display: 'flex', gap: '10px', margin: '12px 15px 0', padding: '12px 14px', ['--i' as string]: 2 } as CSSProperties}>
          <div style={{ color: '#2B2B3A', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '19px' }}>
            <span style={{ fontWeight: 700 }}>{doctor.title}.</span> {doctor.message}
          </div>
          <button className="tap" onClick={() => setDismissed((d) => [...d, doctor.kind])} aria-label="Masquer" style={{ color: '#C2621F', fontFamily: FONT, fontSize: '18px', fontWeight: 700 }}>×</button>
        </div>
      )}

      {/* … sinon, quand tout est calme, la fiche du guide du jour, sur une ligne */}
      {!hasNow && (
        <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '8px', margin: '20px 15px 0', ['--i' as string]: 1 } as CSSProperties}>
          <div style={{ ...sectionLabel, paddingInline: '4px' }}>À lire aujourd’hui</div>
          <button className="tap" onClick={() => nav.set({ hubTab: 'parcours', guideOpen: tip.id })} style={{ alignItems: 'center', display: 'flex', gap: '12px', padding: '4px 4px', textAlign: 'left' }}>
            <div style={{ fontSize: '20px' }}>{tip.emoji}</div>
            <div style={{ color: '#2B2B3A', flexGrow: 1, fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '20px' }}>{tip.title} <span style={{ color: '#A3A6B8', fontWeight: 500 }}>· {tip.minutes} min</span></div>
            <Chevron />
          </button>
        </div>
      )}
    </div>
  );
}
