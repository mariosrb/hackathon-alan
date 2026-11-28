// 16 · Mon diabète · Repas
import { useState, type CSSProperties } from 'react';
import type { Nav } from '../../store';
import { FONT, Img } from '../../ui';
import { IMG } from '../../data';
import { glyco, type MealOutcome } from '../../api';
import { usePolling } from '../../hooks/usePolling';
import { isMeal, mealEmoji } from '../../lib/meals';
import { hm, sameDay, toDate } from '../../lib/time';
import { t, lang } from '../../lib/i18n';

const i = (n: number) => ({ ['--i' as string]: n }) as CSSProperties;
const weekday = () => [t('Dim.', 'Sun.'), t('Lun.', 'Mon.'), t('Mar.', 'Tue.'), t('Mer.', 'Wed.'), t('Jeu.', 'Thu.'), t('Ven.', 'Fri.'), t('Sam.', 'Sat.')];

const card: CSSProperties = {
  backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column',
  gap: '10px', padding: '12px',
};
const pill: CSSProperties = { backgroundColor: '#FFFFFF', borderRadius: '12px', flexBasis: '0%', flexGrow: 1, paddingBlock: '6px', paddingInline: '10px' };
const pillText: CSSProperties = { color: '#55586F', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' };
const title: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' };
const sub: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '13px', lineHeight: '16px' };

// prévu vs réel : « comme prévu » quand le pic réel est à moins de 30 mg/dL de la prévision
const asPredicted = (m: MealOutcome) =>
  m.status === 'ok' && m.peak_mgdl !== null && m.predicted_peak_mgdl !== null && Math.abs(m.peak_mgdl - m.predicted_peak_mgdl) <= 30;

function MealCard({ meal, idx, photo, current }: { meal: MealOutcome; idx: number; photo?: string; current?: string }) {
  const emoji = mealEmoji(meal.label);
  const predicted = meal.predicted_peak_mgdl && meal.predicted_peak_time ? `~${meal.predicted_peak_mgdl} ${t('vers', 'around')} ${hm(meal.predicted_peak_time)}` : '—';
  const real = meal.peak_mgdl ? `${meal.peak_mgdl}${meal.peak_time ? ` ${t('à', 'at')} ${hm(meal.peak_time)}` : ''}` : '—';
  return (
    <div className="rise" style={{ ...card, ...i(idx) }}>
      <div style={{ alignItems: 'center', display: 'flex', gap: '12px' }}>
        {!photo ? (
          <div style={{ alignItems: 'center', backgroundColor: '#FFF1E6', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
            <div style={{ color: '#000000', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '22px', lineHeight: '28px' }}>{emoji}</div>
          </div>
        ) : (
          <div
            style={{
              backgroundImage: `url(${photo})`, backgroundPosition: '50%', backgroundSize: 'cover', borderRadius: '14px', flexShrink: 0, height: '48px', width: '48px',
            }}
          />
        )}
        <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
          <div style={title}>
            {meal.label} · {hm(meal.ts)}
          </div>
          <div style={sub}>
            {(lang() === 'en' && meal.details?.dish_name_en) || meal.description || t('Repas', 'Meal')}{meal.carbs !== null ? ` · ${Math.round(meal.carbs)} ${t('g de glucides', 'g of carbs')}` : ''}{meal.insulin ? ` · ${meal.insulin} U` : ''}
          </div>
        </div>
      </div>
      <div style={{ alignItems: 'center', display: 'flex', gap: '8px' }}>
        <div style={pill}>
          <div style={pillText}>
            {t('Prévu', 'Expected')} <span style={{ color: '#2B2B3A', fontWeight: 700 }}>{predicted}</span>
          </div>
        </div>
        {meal.status === 'ok' ? (
          <>
            <div style={pill}>
              <div style={pillText}>
                {t('Réel', 'Actual')} <span style={{ color: '#2B2B3A', fontWeight: 700 }}>{real}</span>
              </div>
            </div>
            <div style={{ alignItems: 'center', backgroundColor: '#4CB86A', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '26px', justifyContent: 'center', width: '26px' }}>
              <svg width="12" height="12" viewBox="0 0 20 20" style={{ display: 'inline-block', flexShrink: 0 }}>
                <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </>
        ) : (
          <div style={{ ...pill, backgroundColor: '#FFF1E6' }}>
            <div style={{ color: '#C2621F', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' }}>{t('En cours', 'In progress')}{current ? ` · ${current}` : ''}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function Placeholder({ label, onClick, idx }: { label: string; onClick: () => void; idx: number }) {
  return (
    <button
      className="tap rise"
      onClick={onClick}
      style={{ alignItems: 'center', borderColor: '#D9D9F7', borderRadius: '22px', borderStyle: 'dashed', borderWidth: '1.5px', display: 'flex', gap: '12px', padding: '14px', ...i(idx) }}
    >
      <div style={{ alignItems: 'center', backgroundColor: '#F4F4FA', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
          <path d="M12 5v14M5 12h14" fill="none" stroke="#8A8DA8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
        <div style={title}>{label}</div>
        <div style={sub}>{t('Pas encore. Touche le bouton photo au moment de manger.', 'Not yet. Tap the photo button when you eat.')}</div>
      </div>
    </button>
  );
}

export default function Repas({ nav }: { nav: Nav }) {
  const [day, setDay] = useState(0);
  const { connection, status, photos } = nav.state;
  const userId = connection?.userId;
  const { data, error } = usePolling(() => (userId ? glyco.meals(userId, 72) : null), connection?.mode === 'demo' ? 8000 : 30000, userId);
  const toCamera = () => { nav.set({ photoUrl: undefined, draft: undefined }); nav.go('photo'); };

  const now = status?.now ? toDate(status.now) : new Date();
  const days = [0, 1, 2].map((k) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - k));
  const wd = weekday();
  const labels = days.map((d, k) => (k === 0 ? t('Aujourd’hui', 'Today') : k === 1 ? t('Hier', 'Yesterday') : `${wd[d.getDay()]} ${d.getDate()}`));
  const ofDay = (data ?? []).filter((m) => isMeal(m) && sameDay(toDate(m.ts), days[day]));
  const fc = status?.forecast;
  const current = fc?.current ? `${fc.current.glucose_mgdl} ${fc.trend?.arrow ?? ''}` : undefined;
  const done = ofDay.filter((m) => m.status === 'ok' && m.predicted_peak_mgdl !== null);
  const summary = !userId
    ? t('Connecte ton capteur, puis photographie tes repas : je te montre leur effet sur ta courbe.', 'Connect your sensor, then photograph your meals: I’ll show you their effect on your curve.')
    : error && !data ? error
    : done.length === 0 ? t('Plus tu photographies tes repas, plus mes estimations collent à toi.', 'The more meals you photograph, the closer my estimates get to you.')
    : done.every(asPredicted) ? t('Tes derniers repas ont fait réagir ton corps comme prévu. Plus tu photographies, plus mes estimations collent à toi.', 'Your last meals made your body react as expected. The more you photograph, the closer my estimates get to you.')
    : t('Certains repas t’ont fait réagir un peu différemment de ma prévision : j’apprends de chaque repas.', 'Some meals made you react a bit differently from my forecast: I learn from every meal.');
  const slots = new Set(ofDay.map((m) => m.label));
  const hasSlot = (...names: string[]) => names.some((n) => slots.has(n));

  return (
    <>
      <div style={{ display: 'flex', gap: '8px', paddingInline: '15px', paddingTop: '14px' }}>
        {labels.map((d, k) => {
          const on = k === day;
          return (
            <button key={d} className="tap" onClick={() => setDay(k)} style={{ backgroundColor: on ? '#5B5BF0' : '#F4F4FA', borderRadius: '999px', paddingBlock: '9px', paddingInline: '16px' }}>
              <div style={{ color: on ? '#FFFFFF' : '#55586F', fontFamily: FONT, fontSize: '14px', fontWeight: on ? 700 : 600, lineHeight: '18px' }}>{d}</div>
            </button>
          );
        })}
      </div>

      <div
        className="rise"
        style={{
          alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '20px', display: 'flex', gap: '10px', marginLeft: '15px', marginRight: '15px', marginTop: '14px',
          paddingBlock: '12px', paddingInline: '14px', ...i(0),
        }}
      >
        <Img src={IMG.moAvatar} w={36} h={36} />
        <div style={{ color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '19px' }}>{summary}</div>
      </div>
      <div key={day} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '110px', overflowY: 'auto', paddingInline: '15px', paddingTop: '16px', scrollbarWidth: 'none' }}>
        {ofDay.map((m, k) => (
          <MealCard key={m.id} meal={m} idx={k + 1} photo={m.details ? photos[m.details.id] : undefined} current={current} />
        ))}
        {day === 0 && !hasSlot('Déjeuner', 'Lunch') && now.getHours() < 16 && <Placeholder label={t('Déjeuner', 'Lunch')} onClick={toCamera} idx={ofDay.length + 1} />}
        {day === 0 && !hasSlot('Dîner', 'Dinner') && <Placeholder label={t('Dîner', 'Dinner')} onClick={toCamera} idx={ofDay.length + 2} />}
        {day > 0 && ofDay.length === 0 && (
          <div className="rise" style={{ ...card, alignItems: 'center', flexDirection: 'row', gap: '12px' }}>
            <div style={{ alignItems: 'center', backgroundColor: '#F4F4FA', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
              <div style={{ color: '#000000', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '22px', lineHeight: '28px' }}>🍽️</div>
            </div>
            <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
              <div style={title}>{t('Aucun repas ce jour-là', 'No meals that day')}</div>
              <div style={sub}>{t('Les repas que tu photographies apparaîtront ici, avec ta courbe.', 'The meals you photograph will show up here, with your curve.')}</div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
