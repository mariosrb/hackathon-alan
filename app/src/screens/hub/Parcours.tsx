// 14 · Mon diabète · Parcours
import { Fragment, useState, type CSSProperties, type ReactNode } from 'react';
import type { Nav } from '../../store';
import { FONT, Img } from '../../ui';
import { IMG, PARCOURS, QUESTIONS } from '../../data';

type Step = { title: string; sub: string; done: boolean; current?: boolean };

const i = (n: number) => ({ ['--i' as string]: n }) as CSSProperties;

// Phrase d'intro de Mo, à partir des réponses de l'onboarding (sinon texte de la maquette).
function intro(pese: string[]): ReactNode {
  const labels = pese
    .map((id) => QUESTIONS.pese.options.find((o) => o.id === id)?.label)
    .filter((l): l is NonNullable<typeof l> => !!l)
    .map((l) => l.charAt(0).toLowerCase() + l.slice(1));
  const list = labels.length ? labels : ['les repas', 'toutes ces infos'];
  return (
    <>
      Tu m’as dit que{' '}
      {list.map((l, k) => (
        <Fragment key={l}>
          {k > 0 && (k === list.length - 1 ? ' et ' : ', ')}
          <span style={{ fontWeight: 700 }}>{l}</span>
        </Fragment>
      ))}{' '}
      {list.length > 1 ? 'te pesaient' : 'te pesait'}. On commence par là, 2 minutes par jour.
    </>
  );
}

function Check() {
  return (
    <div style={{ alignItems: 'center', backgroundColor: '#4CB86A', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '30px', justifyContent: 'center', width: '30px' }}>
      <svg width="13" height="13" viewBox="0 0 20 20" style={{ display: 'inline-block', flexShrink: 0 }}>
        <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function StepCard({ step, n, onStart, idx }: { step: Step; n: number; onStart: () => void; idx: number }) {
  if (step.current) {
    return (
      <div
        className="rise"
        style={{
          backgroundImage: 'linear-gradient(in oklab 180deg, #F1F1FF 0%, #E6E6FF 100%)', backgroundOrigin: 'border-box', borderColor: '#5B5BF0', borderRadius: '22px',
          borderStyle: 'solid', borderWidth: '2px', display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', ...i(idx),
        }}
      >
        <div style={{ alignItems: 'center', display: 'flex', gap: '12px' }}>
          <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#5B5BF0', borderRadius: '999px', borderStyle: 'solid', borderWidth: '3px', display: 'flex', flexShrink: 0, height: '30px', justifyContent: 'center', width: '30px' }}>
            <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '13px', fontWeight: 800, lineHeight: '16px' }}>{n}</div>
          </div>
          <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1 }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 800, lineHeight: '20px' }}>{step.title}</div>
            <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '13px', lineHeight: '16px' }}>{step.sub}</div>
          </div>
        </div>
        <button
          className="tap"
          onClick={onStart}
          style={{ alignItems: 'center', backgroundColor: '#5B5BF0', borderRadius: '14px', display: 'flex', flexShrink: 0, height: '46px', justifyContent: 'center' }}
        >
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>Commencer</div>
        </button>
      </div>
    );
  }
  return (
    <div
      className="rise"
      style={{
        alignItems: 'center', backgroundColor: step.done ? '#FAFAFE' : '#FFFFFF', borderColor: '#EEF0F7', borderRadius: '20px', borderStyle: 'solid', borderWidth: '1px',
        display: 'flex', gap: '12px', paddingBlock: '12px', paddingInline: '14px', ...i(idx),
      }}
    >
      {step.done ? (
        <Check />
      ) : (
        <div style={{ alignItems: 'center', backgroundColor: '#F0F0F6', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '30px', justifyContent: 'center', width: '30px' }}>
          <div style={{ color: '#8A8DA8', fontFamily: FONT, fontSize: '13px', fontWeight: 800, lineHeight: '16px' }}>{n}</div>
        </div>
      )}
      <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1 }}>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>{step.title}</div>
        <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '13px', lineHeight: '16px' }}>{step.done ? `${step.sub} · Fait` : step.sub}</div>
      </div>
    </div>
  );
}

export default function Parcours({ nav }: { nav: Nav }) {
  const [week, setWeek] = useState(1);
  const w = PARCOURS.find((p) => p.week === week) ?? PARCOURS[0];
  const steps = w.steps as readonly Step[];
  const done = steps.filter((s) => s.done).length;

  return (
    <>
      <div
        className="rise"
        style={{
          alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '22px', display: 'flex', gap: '12px', marginLeft: '15px', marginRight: '15px', marginTop: '14px',
          paddingBlock: '14px', paddingInline: '16px', ...i(0),
        }}
      >
        <Img src={IMG.moAvatar} w={40} h={40} />
        <div style={{ color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '20px' }}>{intro(nav.state.answers.pese)}</div>
      </div>

      <div style={{ display: 'flex', gap: '8px', paddingInline: '15px', paddingTop: '14px' }}>
        {PARCOURS.map((p) => {
          const on = p.week === week;
          return (
            <button
              key={p.week}
              className="tap"
              onClick={() => setWeek(p.week)}
              style={{ backgroundColor: on ? '#5B5BF0' : '#F4F4FA', borderRadius: '999px', paddingBlock: '9px', paddingInline: '16px' }}
            >
              <div style={{ color: on ? '#FFFFFF' : '#55586F', fontFamily: FONT, fontSize: '14px', fontWeight: on ? 700 : 600, lineHeight: '18px' }}>Semaine {p.week}</div>
            </button>
          );
        })}
      </div>

      <div key={week} style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingInline: '15px', paddingTop: '14px' }}>
        <div style={{ alignItems: 'baseline', display: 'flex', justifyContent: 'space-between', paddingInline: '4px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '18px', fontWeight: 800, lineHeight: '22px' }}>{w.title}</div>
          <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 700, lineHeight: '18px', flexShrink: 0 }}>
            {done} / {steps.length}
          </div>
        </div>
        {steps.map((s, k) => (
          <StepCard key={s.title} step={s} n={k + 1} idx={k + 1} onStart={() => nav.toast('Leçon : bientôt dans la démo')} />
        ))}
      </div>
    </>
  );
}
