// 16 · Mon diabète · Repas
import { useState, type CSSProperties } from 'react';
import type { Nav } from '../../store';
import { FONT, Img } from '../../ui';
import { IMG, LIVE, type Meal } from '../../data';

const i = (n: number) => ({ ['--i' as string]: n }) as CSSProperties;
const DAYS = ['Aujourd’hui', 'Hier', 'Jeu. 26'] as const;

const card: CSSProperties = {
  backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column',
  gap: '10px', padding: '12px',
};
const pill: CSSProperties = { backgroundColor: '#FFFFFF', borderRadius: '12px', flexBasis: '0%', flexGrow: 1, paddingBlock: '6px', paddingInline: '10px' };
const pillText: CSSProperties = { color: '#55586F', fontFamily: FONT, fontSize: '12px', lineHeight: '16px' };
const title: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' };
const sub: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '13px', lineHeight: '16px' };

const isLunch = (m: Meal) => m.id === 'dej' || m.label.toLowerCase().startsWith('déj');

function MealCard({ meal, idx }: { meal: Meal; idx: number }) {
  return (
    <div className="rise" style={{ ...card, ...i(idx) }}>
      <div style={{ alignItems: 'center', display: 'flex', gap: '12px' }}>
        {meal.emoji && !meal.photo ? (
          <div style={{ alignItems: 'center', backgroundColor: '#FFF1E6', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
            <div style={{ color: '#000000', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '22px', lineHeight: '28px' }}>{meal.emoji}</div>
          </div>
        ) : (
          <div
            style={{
              backgroundImage: `url(${meal.photo ?? IMG.pasta})`, backgroundPosition: '50%', backgroundSize: 'cover', borderRadius: '14px', flexShrink: 0, height: '48px', width: '48px',
            }}
          />
        )}
        <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
          <div style={title}>
            {meal.label} · {meal.time}
          </div>
          <div style={sub}>
            {meal.detail} · {meal.carbs} g de glucides
          </div>
        </div>
      </div>
      <div style={{ alignItems: 'center', display: 'flex', gap: '8px' }}>
        <div style={pill}>
          <div style={pillText}>
            Prévu <span style={{ color: '#2B2B3A', fontWeight: 700 }}>{meal.predicted}</span>
          </div>
        </div>
        {meal.status === 'ok' ? (
          <>
            <div style={pill}>
              <div style={pillText}>
                Réel <span style={{ color: '#2B2B3A', fontWeight: 700 }}>{meal.real}</span>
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
            <div style={{ color: '#C2621F', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' }}>En cours · {LIVE.value} ↗</div>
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
        <div style={sub}>Pas encore. Touche le bouton photo au moment de manger.</div>
      </div>
    </button>
  );
}

export default function Repas({ nav }: { nav: Nav }) {
  const [day, setDay] = useState(0);
  const meals = nav.state.meals;
  const hasLunch = meals.some(isLunch);
  const toCamera = () => { nav.set({ photoUrl: undefined }); nav.go('photo'); };

  return (
    <>
      <div style={{ display: 'flex', gap: '8px', paddingInline: '15px', paddingTop: '14px' }}>
        {DAYS.map((d, k) => {
          const on = k === day;
          return (
            <button key={d} className="tap" onClick={() => setDay(k)} style={{ backgroundColor: on ? '#5B5BF0' : '#F4F4FA', borderRadius: '999px', paddingBlock: '9px', paddingInline: '16px' }}>
              <div style={{ color: on ? '#FFFFFF' : '#55586F', fontFamily: FONT, fontSize: '14px', fontWeight: on ? 700 : 600, lineHeight: '18px' }}>{d}</div>
            </button>
          );
        })}
      </div>

      {day === 0 ? (
        <>
          <div
            className="rise"
            style={{
              alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '20px', display: 'flex', gap: '10px', marginLeft: '15px', marginRight: '15px', marginTop: '14px',
              paddingBlock: '12px', paddingInline: '14px', ...i(0),
            }}
          >
            <Img src={IMG.moAvatar} w={36} h={36} />
            <div style={{ color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '19px' }}>
              Ce matin, ton corps a réagi <span style={{ fontWeight: 700 }}>comme prévu</span>. Plus tu photographies, plus mes estimations collent à toi.
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingInline: '15px', paddingTop: '16px' }}>
            {meals.map((m, k) => (
              <MealCard key={m.id} meal={m} idx={k + 1} />
            ))}
            {!hasLunch && <Placeholder label="Déjeuner" onClick={toCamera} idx={meals.length + 1} />}
            <Placeholder label="Dîner" onClick={toCamera} idx={meals.length + 2} />
          </div>
        </>
      ) : (
        <div key={day} style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingInline: '15px', paddingTop: '16px' }}>
          <div className="rise" style={{ ...card, alignItems: 'center', flexDirection: 'row', gap: '12px' }}>
            <div style={{ alignItems: 'center', backgroundColor: '#F4F4FA', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '48px', justifyContent: 'center', width: '48px' }}>
              <div style={{ color: '#000000', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '22px', lineHeight: '28px' }}>🍽️</div>
            </div>
            <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
              <div style={title}>Aucun repas ce jour-là</div>
              <div style={sub}>Les repas que tu photographies apparaîtront ici, avec ta courbe.</div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
