// 3-6 · Questions d'onboarding (artboards Paper L8-1, NG-1, RO-1, PK-1)
import type { CSSProperties } from 'react';
import type { Nav, Screen } from '../store';
import { IMG, questions, type QuestionKey } from '../data';
import { t } from '../lib/i18n';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';

const card: CSSProperties = {
  alignItems: 'center', backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px',
  display: 'flex', flexDirection: 'column', flexShrink: 0, gap: '4px', height: '84px', justifyContent: 'center', paddingInline: '14px', width: '168px',
};
const cardSelected: CSSProperties = {
  backgroundImage: 'linear-gradient(in oklab 180deg, #F1F1FF 0%, #E2E2FF 100%)', backgroundOrigin: 'border-box', borderColor: '#5B5BF0', borderWidth: '2px',
};
const label: CSSProperties = { color: '#5B5BF0', fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '21px', textAlign: 'center' };

type Props = { nav: Nav; q: QuestionKey; step: number; next: Screen };

export default function Question({ nav, q, step, next }: Props) {
  const question = questions()[q];
  const selected = nav.state.answers[q];
  const few = question.options.length <= 4;

  const toggle = (id: string) => {
    const newArr = question.multi
      ? selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
      : [id];
    nav.set((s) => ({ answers: { ...s.answers, [q]: newArr } }));
  };

  const onContinue = () => {
    if (!selected.length) return;
    // q='capteur' : 'porte' / 'prescrit' → choix du capteur ; sinon aussi (pour garder la démo fluide)
    nav.go(q === 'capteur' ? 'capteur-choix' : next);
  };

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar onClose={() => nav.go('today')} />
      <div style={{ display: 'flex', gap: '6px', paddingInline: '22px', paddingTop: '14px' }}>
        {[1, 2, 3, 4].map((n) => (
          <div key={n} style={{ backgroundColor: n <= step ? '#5B5BF0' : '#E6E6F4', borderRadius: '999px', flexBasis: '0%', flexGrow: 1, height: '5px', transition: 'background-color 0.3s' }} />
        ))}
      </div>
      <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '14px', paddingInline: '26px', paddingTop: few ? '80px' : '56px' }}>
        <Img src={IMG.moAvatar} w={76} h={76} />
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '25px', fontWeight: 700, lineHeight: '31px', textAlign: 'center' }}>{question.title}</div>
        <div style={{ backgroundColor: '#EEEEFE', borderRadius: '999px', paddingBlock: '6px', paddingInline: '14px' }}>
          <div style={{ color: '#3434B8', fontFamily: FONT, fontSize: '15px', fontWeight: 500, lineHeight: '18px' }}>
            {question.multi ? t('Plusieurs réponses possibles', 'Several answers possible') : t('Une seule réponse', 'One answer only')}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', paddingInline: '22px', paddingTop: few ? '110px' : '52px' }}>
        {question.options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button key={o.id} className="tap" onClick={() => toggle(o.id)} style={{ ...card, ...(on ? cardSelected : null) }}>
              <div style={{ ...label, ...(on ? { color: '#2B2B3A' } : null) }}>{o.label}</div>
            </button>
          );
        })}
      </div>
      <div style={{ alignItems: 'center', bottom: '34px', display: 'flex', flexDirection: 'column', gap: '14px', left: '22px', position: 'absolute', width: '346px' }}>
        <PrimaryButton onClick={onContinue} disabled={!selected.length}>{t('Continuer', 'Continue')}</PrimaryButton>
        <button className="tap" onClick={() => nav.go(next)} style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '18px' }}>
          {t('Je préfère ne pas dire', 'I’d rather not say')}
        </button>
      </div>
    </ScreenRoot>
  );
}
