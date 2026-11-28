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
import { isMeal, mealEmoji } from '../../lib/meals';
import { hm, ms } from '../../lib/time';
import type { Forecast, MealOutcome } from '../../api';
import { suggestedTopic } from '../../lib/guide';
import { t } from '../../lib/i18n';
import { ARROWS, moodOf, row, rowEmoji, rowSub, rowTitle, sectionTitle, whiteCard } from '../../lib/look';

const typo = (t: string) => t.replace(/'/g, '’');

// Pour chaque alerte : une phrase courte et douce pour Mo, et une seule action dans « Maintenant ».
// Le texte complet du backend reste le repli pour les autres alertes.
const alerts = (): Record<string, { mo: string; action: string }> => ({
  very_low: {
    mo: t('Tu es très bas. Prends du sucre tout de suite, je reste avec toi.', 'You’re very low. Have some sugar right now, I’m staying with you.'),
    action: t('15 g de sucre rapide maintenant. Si tu te sens mal, appelle quelqu’un.', '15 g of fast sugar now. If you feel unwell, call someone.'),
  },
  low: {
    mo: t('Tu es sous 70. Prends 15 g de sucre rapide, je reste avec toi.', 'You’re under 70. Have 15 g of fast sugar, I’m staying with you.'),
    action: t('15 g de sucre rapide, puis on regarde à nouveau dans 15 min.', '15 g of fast sugar, then we’ll check again in 15 min.'),
  },
  hypo_risk: {
    mo: t('Je te vois descendre. Garde un sucre à portée de main, je surveille avec toi.', 'I see you dropping. Keep some sugar within reach, I’m watching with you.'),
    action: t('Garde 15 g de sucre à portée de main. On regarde à nouveau dans 15 min.', 'Keep 15 g of sugar within reach. We’ll check again in 15 min.'),
  },
  rapid_fall: {
    mo: t('Ta glycémie descend vite. Pas de panique, je garde un œil dessus.', 'Your glucose is dropping fast. Don’t panic, I’m keeping an eye on it.'),
    action: t('Garde un sucre à portée de main.', 'Keep some sugar within reach.'),
  },
  high_coming: {
    mo: t('Ça monte un peu fort. Un verre d’eau et quelques pas peuvent aider.', 'It’s rising a bit fast. A glass of water and a few steps can help.'),
    action: t('Je te préviens quand ça redescend.', 'I’ll tell you when it comes back down.'),
  },
  high_persistent: {
    mo: t('Tu es haut depuis un moment. Ça arrive, on regarde ensemble ce qui peut l’expliquer.', 'You’ve been high for a while. It happens, let’s look together at what might explain it.'),
    action: t('Si ça dure, parles-en à ton médecin.', 'If it lasts, talk to your doctor about it.'),
  },
});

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
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '17px', fontWeight: 700, lineHeight: '22px' }}>{t('Connecte ton capteur pour voir ta courbe', 'Connect your sensor to see your curve')}</div>
        <PrimaryButton onClick={() => nav.go('capteur-choix')}>{t('Connecter mon capteur', 'Connect my sensor')}</PrimaryButton>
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
  const ALERTS = alerts();
  const moSays = status.error && !s ? status.error
    : !s ? t('Je regarde ta courbe…', 'Looking at your curve…')
    : signal ? ALERTS[signal.kind]?.mo ?? `${typo(signal.title)}.`
    : typo(story.data?.cards[0]?.text ?? s.mo.message);
  const hasNow = !!signal || !!digesting;

  // Toucher ce que dit Mo ouvre la conversation, avec son message en premier
  const talkToMo = () => nav.set({ chat: [{ from: 'mo', text: moSays }], hubTab: 'mo' });
  const alertEmoji = signal ? (signal.kind.includes('high') ? '📈' : '🍬') : '';

  return (
    <div className="hub-scroll" style={{ flex: '1 1 0%', minHeight: 0, overflowX: 'hidden', overflowY: 'auto', paddingBottom: '120px' }}>
      {/* Le héros, centré comme sur l'accueil d'Alan : Mo (halo à la couleur du moment), le chiffre, ce qu'il veut dire */}
      <div className="rise" style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '18px', ['--i' as string]: 0 } as CSSProperties}>
        <button className="tap" onClick={talkToMo} aria-label={t('Parler à Mo', 'Talk to Mo')} style={{ marginBottom: '10px' }}>
          <div className="mo-halo" style={{ '--aura': mood.aura } as CSSProperties}>
            <Img src={IMG.moAvatar} w={84} h={84} />
          </div>
        </button>
        <button className="tap" onClick={() => nav.go('courbe')} aria-label={t('Voir ma courbe et ma prévision en grand', 'See my curve and forecast in full')} style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <div style={{ alignItems: 'baseline', display: 'flex', gap: '6px' }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '56px', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: '60px' }}>{current?.glucose_mgdl ?? '—'}</div>
            <div style={{ color: '#A3A6B8', fontFamily: FONT, fontSize: '14px' }}>mg/dL</div>
          </div>
          <div style={{ alignItems: 'center', color: mood.fg, display: 'flex', fontFamily: FONT, fontSize: '18px', fontWeight: 700, gap: '7px', lineHeight: '23px', transition: 'color 0.6s' }}>
            <span style={{ backgroundColor: mood.fg, borderRadius: '999px', display: 'inline-block', height: '7px', width: '7px' }} />
            {mood.phrase} {ARROWS[fc?.trend?.arrow ?? ''] ?? ''}
          </div>
        </button>
      </div>

      {/* La courbe, grande : on la touche pour la prévision détaillée */}
      <button
        className="tap rise"
        onClick={() => nav.go('courbe')}
        aria-label={t('Voir ma courbe et ma prévision en grand', 'See my curve and forecast in full')}
        style={{ ...whiteCard, display: 'flex', flexDirection: 'column', gap: '10px', margin: '16px 15px 0', padding: '16px 14px 12px', width: 'calc(100% - 30px)', ['--i' as string]: 1 } as CSSProperties}
      >
        {glucose.data ? (
          <GlucoseChart variant="calm" zoneTint={mood.tint} readings={glucose.data.readings} now={glucose.data.now} curve={curve} height={200} width={330}
            meals={mealList.map((m) => ({ time: m.ts, emoji: '' }))} />
        ) : (
          <div style={{ height: '200px' }} />
        )}
        <div style={{ alignSelf: 'flex-end', color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 700 }}>{t('Voir ma prévision ›', 'See my forecast ›')}</div>
      </button>

      {/* Ce que dit Mo : carte douce comme celles d'Alan, la mascotte qui dépasse. On la touche pour lui répondre. */}
      <button
        className="tap rise"
        onClick={talkToMo}
        style={{
          alignItems: 'center', backgroundImage: 'linear-gradient(120deg, #EEF2FF 0%, #F3F0FF 100%)', borderRadius: '24px', boxShadow: '#5B5BF026 0px 12px 26px -16px',
          display: 'flex', gap: '6px', margin: '14px 15px 0', minHeight: '104px', overflow: 'hidden', padding: '16px 0 16px 18px', position: 'relative', textAlign: 'left',
          width: 'calc(100% - 30px)', ['--i' as string]: 2,
        } as CSSProperties}
      >
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, gap: '8px', minWidth: 0, paddingRight: '78px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '21px' }}>{moSays}</div>
          <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 600 }}>{t('Répondre à Mo ›', 'Reply to Mo ›')}</div>
        </div>
        <img src={IMG.moWave} alt="" style={{ bottom: '-14px', position: 'absolute', right: '-10px', width: '96px' }} />
      </button>

      {/* Ce qui compte maintenant (couleurs fixes de l'app) */}
      {hasNow && (
        <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '24px 15px 0', ['--i' as string]: 3 } as CSSProperties}>
          <div style={sectionTitle}>{t('Maintenant', 'Now')}</div>
          {signal ? (
            <div style={{ ...row, alignItems: 'flex-start', flexDirection: 'column', gap: '10px', height: 'auto', padding: '14px 16px' }}>
              <div style={{ alignItems: 'center', display: 'flex', gap: '14px' }}>
                <div style={rowEmoji}>{alertEmoji}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div style={rowTitle}>{typo(signal.title)}</div>
                  <div style={rowSub}>{typo(ALERTS[signal.kind]?.action ?? signal.message)}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', paddingLeft: '46px' }}>
                <button className="tap" onClick={() => { setDismissed((d) => [...d, signal.kind]); nav.toast(t('C’est noté, je surveille avec toi', 'Got it, I’ll keep watching with you')); }}
                  style={{ backgroundColor: '#5B5BF0', borderRadius: '999px', color: '#FFFFFF', fontFamily: FONT, fontSize: '14px', fontWeight: 700, padding: '8px 16px' }}>
                  {t('C’est noté', 'Got it')}
                </button>
                <button className="tap" onClick={() => setDismissed((d) => [...d, signal.kind])} style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 600, padding: '8px 6px' }}>
                  {t('Masquer', 'Dismiss')}
                </button>
              </div>
            </div>
          ) : digesting && (
            <button className="tap" onClick={() => nav.set({ hubTab: 'repas' })} style={{ ...row, height: 'auto', padding: '14px 16px 14px 14px', textAlign: 'left' }}>
              <div style={rowEmoji}>{mealEmoji(digesting.label)}</div>
              <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
                <div style={rowTitle}>{t('Repas en digestion', 'Meal being digested')}</div>
                <div style={rowSub}>{t('Pic vers', 'Peak around')} {hm(digesting.predicted_peak_time!)}{digesting.predicted_peak_mgdl ? `${t(', autour de ', ', about ')}${digesting.predicted_peak_mgdl}` : ''}. {t('C’est normal, puis ça redescend.', 'That’s normal, then it comes back down.')}</div>
              </div>
              <Chevron />
            </button>
          )}
        </div>
      )}

      {/* Suggestion de voir son médecin (rare) */}
      {doctor && (
        <div className="rise" style={{ ...row, height: 'auto', margin: '12px 15px 0', padding: '14px 16px', width: 'calc(100% - 30px)', ['--i' as string]: 4 } as CSSProperties}>
          <div style={rowEmoji}>🩺</div>
          <div style={{ color: '#2B2B3A', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '19px' }}>
            <span style={{ fontWeight: 700 }}>{doctor.title}.</span> {doctor.message}
          </div>
          <button className="tap" onClick={() => setDismissed((d) => [...d, doctor.kind])} aria-label={t('Masquer', 'Dismiss')} style={{ color: '#8A8DA8', fontFamily: FONT, fontSize: '18px', fontWeight: 700 }}>×</button>
        </div>
      )}

      {/* La fiche du guide du jour, en ligne comme sur Alan */}
      {!hasNow && (
        <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '24px 15px 0', ['--i' as string]: 3 } as CSSProperties}>
          <div style={sectionTitle}>{t('À lire aujourd’hui', 'To read today')}</div>
          <button className="tap" onClick={() => nav.set({ hubTab: 'parcours', guideOpen: tip.id })} style={{ ...row, textAlign: 'left' }}>
            <div style={rowEmoji}>{tip.emoji}</div>
            <div style={{ ...rowTitle, flexGrow: 1 }}>{tip.title}</div>
            <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '15px' }}>{tip.minutes} min</div>
            <Chevron />
          </button>
        </div>
      )}
    </div>
  );
}
