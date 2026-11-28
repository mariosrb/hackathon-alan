// 14 · Mon diabète · Mon guide (ex-Parcours) : des fiches par thème, pas des semaines. On touche une fiche,
// elle s'ouvre par le bas. Contenu et sources dans src/guide.ts.
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import type { Nav } from '../../store';
import { FONT, Img } from '../../ui';
import { IMG, QUESTIONS } from '../../data';
import { GUIDE, type GuideTopic } from '../../guide';
import { ALL_TOPICS, suggestedTopic, topicById } from '../../lib/guide';
import GuideSheet from '../../components/GuideSheet';

const i = (n: number) => ({ ['--i' as string]: n }) as CSSProperties;

function intro(pese: string[], next: GuideTopic): ReactNode {
  const labels = pese
    .map((id) => QUESTIONS.pese.options.find((o) => o.id === id)?.label)
    .filter((l): l is NonNullable<typeof l> => !!l)
    .map((l) => l.charAt(0).toLowerCase() + l.slice(1));
  return (
    <>
      {labels.length > 0 && (
        <>
          Tu m’as dit que{' '}
          {labels.map((l, k) => (
            <Fragment key={l}>
              {k > 0 && (k === labels.length - 1 ? ' et ' : ', ')}
              <span style={{ fontWeight: 700 }}>{l}</span>
            </Fragment>
          ))}{' '}
          {labels.length > 1 || /^les /.test(labels[0]) ? 'te pesaient' : 'te pesait'}.{' '}
        </>
      )}
      Commence par <span style={{ fontWeight: 700 }}>{next.title.toLowerCase()}</span> : {next.minutes} min, et tu seras plus serein·e.
    </>
  );
}

export default function Guide({ nav }: { nav: Nav }) {
  const { answers, guideRead, guideOpen } = nav.state;
  const next = suggestedTopic(answers.pese, guideRead);
  const open = (id?: string) => nav.set({ guideOpen: id });
  const opened = topicById(guideOpen);
  let k = 1;

  return (
    <>
      <div className="hub-scroll" style={{ flex: '1 1 0%', minHeight: 0, overflowY: 'auto', paddingBottom: '120px' }}>
        <button
          className="tap rise"
          onClick={() => open(next.id)}
          style={{ alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '22px', display: 'flex', gap: '12px', margin: '14px 15px 0', padding: '14px 16px', width: 'calc(100% - 30px)', ...i(0) }}
        >
          <Img src={IMG.moAvatar} w={40} h={40} />
          <div style={{ color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '20px' }}>{intro(answers.pese, next)}</div>
        </button>

        <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '13px', fontWeight: 600, lineHeight: '18px', padding: '14px 19px 0' }}>
          {guideRead.length} / {ALL_TOPICS.length} fiches lues · chaque fiche cite ses sources médicales
        </div>

        {GUIDE.map((g) => (
          <div key={g.title} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px 15px 0' }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '18px', fontWeight: 800, lineHeight: '22px', paddingInline: '4px' }}>{g.title}</div>
            {g.topics.map((t) => (
              <TopicRow key={t.id} topic={t} read={guideRead.includes(t.id)} idx={k++} onOpen={() => open(t.id)} />
            ))}
          </div>
        ))}
      </div>
      {opened && (
        <GuideSheet
          topic={opened}
          onClose={() => open(undefined)}
          onDone={() => { nav.set((s) => ({ guideOpen: undefined, guideRead: s.guideRead.includes(opened.id) ? s.guideRead : [...s.guideRead, opened.id] })); }}
        />
      )}
    </>
  );
}

function TopicRow({ topic, read, idx, onOpen }: { topic: GuideTopic; read: boolean; idx: number; onOpen: () => void }) {
  return (
    <button
      className="tap rise"
      onClick={onOpen}
      style={{ alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #EEF0F7', borderRadius: '20px', display: 'flex', gap: '12px', padding: '12px 14px', ...i(Math.min(idx, 8)) }}
    >
      <div style={{ alignItems: 'center', backgroundColor: read ? '#EAF7EE' : '#F4F4FA', borderRadius: '14px', display: 'flex', flexShrink: 0, fontSize: '22px', height: '44px', justifyContent: 'center', width: '44px' }}>
        {topic.emoji}
      </div>
      <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '19px' }}>{topic.title}</div>
        <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '13px', lineHeight: '17px' }}>
          {topic.sub} · {read ? 'Lu' : `${topic.minutes} min`}
        </div>
      </div>
      <svg width="8" height="14" viewBox="0 0 8 14" style={{ flexShrink: 0 }}><path d="M1 1l6 6-6 6" fill="none" stroke="#B4B6CC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  );
}
