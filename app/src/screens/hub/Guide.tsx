// 14 · Mon diabète · Mon guide (ex-Parcours) : des fiches par thème, pas des semaines. On touche une fiche,
// elle s'ouvre par le bas. Même style que l'accueil (carte douce de Mo, sections, lignes d'Alan).
// Contenu et sources dans src/guide.ts (français) et src/guide.en.ts (anglais).
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import type { Nav } from '../../store';
import { Chevron, FONT } from '../../ui';
import { IMG, questions } from '../../data';
import type { GuideTopic } from '../../guide';
import { ALL_TOPICS, guide, suggestedTopic, topicById } from '../../lib/guide';
import { lang, t } from '../../lib/i18n';
import { link, row, rowEmoji, rowSub, rowTitle, sectionTitle, softCard } from '../../lib/look';
import GuideSheet from '../../components/GuideSheet';

const i = (n: number) => ({ ['--i' as string]: n }) as CSSProperties;

function intro(pese: string[], next: GuideTopic): ReactNode {
  const en = lang() === 'en';
  const labels = pese
    .map((id) => questions().pese.options.find((o) => o.id === id)?.label)
    .filter((l): l is NonNullable<typeof l> => !!l)
    .map((l) => l.charAt(0).toLowerCase() + l.slice(1));
  return (
    <>
      {labels.length > 0 && (
        <>
          {t('Tu m’as dit que', 'You told me')}{' '}
          {labels.map((l, k) => (
            <Fragment key={l}>
              {k > 0 && (k === labels.length - 1 ? t(' et ', ' and ') : ', ')}
              <span style={{ fontWeight: 700 }}>{l}</span>
            </Fragment>
          ))}{' '}
          {en ? 'weighed on you' : labels.length > 1 || /^les /.test(labels[0]) ? 'te pesaient' : 'te pesait'}.{' '}
        </>
      )}
      {t('Commence par', 'Start with')} <span style={{ fontWeight: 700 }}>{next.title.toLowerCase()}</span>{t(' : ', ': ')}{next.minutes} min{t(', et tu seras plus serein·e.', ', and you’ll feel calmer.')}
    </>
  );
}

export default function Guide({ nav }: { nav: Nav }) {
  const { answers, guideRead, guideOpen } = nav.state;
  const next = suggestedTopic(answers.pese, guideRead);
  const open = (id?: string) => nav.set({ guideOpen: id });
  const opened = topicById(guideOpen);
  const total = ALL_TOPICS().length;
  let k = 2;

  return (
    <>
      <div className="hub-scroll" style={{ flex: '1 1 0%', minHeight: 0, overflowX: 'hidden', overflowY: 'auto', paddingBottom: '120px' }}>
        {/* Mo suggère la fiche à lire, dans la carte douce d'Alan, comme sur l'accueil */}
        <button
          className="tap rise"
          onClick={() => open(next.id)}
          style={{
            ...softCard, alignItems: 'center', display: 'flex', margin: '16px 15px 0', minHeight: '104px', overflow: 'hidden', padding: '16px 0 16px 18px',
            position: 'relative', textAlign: 'left', width: 'calc(100% - 30px)', ...i(0),
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, gap: '8px', minWidth: 0, paddingRight: '82px' }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 600, lineHeight: '21px' }}>{intro(answers.pese, next)}</div>
            <div style={link}>{t('Lire la fiche ›', 'Read it ›')}</div>
          </div>
          <img src={IMG.moWave} alt="" style={{ bottom: '-14px', position: 'absolute', right: '-10px', width: '96px' }} />
        </button>

        {/* Où j'en suis : une phrase et une barre fine */}
        <div className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '8px', margin: '16px 19px 0', ...i(1) }}>
          <div style={rowSub}>
            <span style={{ color: '#2B2B3A', fontWeight: 700 }}>{guideRead.length} / {total}</span> {t('fiches lues · chaque fiche cite ses sources médicales', 'topics read · every topic cites its medical sources')}
          </div>
          <div style={{ backgroundColor: '#ECEDF5', borderRadius: '999px', height: '4px', overflow: 'hidden' }}>
            <div style={{ backgroundColor: '#5B5BF0', borderRadius: '999px', height: '4px', transition: 'width 0.6s', width: `${(100 * guideRead.length) / Math.max(1, total)}%` }} />
          </div>
        </div>

        {guide().map((g) => (
          <div key={g.title} className="rise" style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '24px 15px 0', ...i(Math.min(k++, 8)) }}>
            <div style={sectionTitle}>{g.title}</div>
            {g.topics.map((topic) => (
              <TopicRow key={topic.id} topic={topic} read={guideRead.includes(topic.id)} onOpen={() => open(topic.id)} />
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

// Une fiche, en ligne comme sur l'accueil d'Alan : l'émoji, le titre, une ligne d'explication, la durée
function TopicRow({ topic, read, onOpen }: { topic: GuideTopic; read: boolean; onOpen: () => void }) {
  return (
    <button className="tap" onClick={onOpen} style={{ ...row, alignItems: 'center', height: 'auto', padding: '12px 16px 12px 14px', textAlign: 'left' }}>
      <div style={rowEmoji}>{topic.emoji}</div>
      <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px', minWidth: 0 }}>
        <div style={rowTitle}>{topic.title}</div>
        <div style={rowSub}>{topic.sub}</div>
      </div>
      {read ? (
        <div style={{ color: '#2E7D46', flexShrink: 0, fontFamily: FONT, fontSize: '14px', fontWeight: 700 }}>{t('Lu ✓', 'Read ✓')}</div>
      ) : (
        <div style={{ color: '#6B6E85', flexShrink: 0, fontFamily: FONT, fontSize: '15px' }}>{topic.minutes} min</div>
      )}
      <Chevron />
    </button>
  );
}
