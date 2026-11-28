// Une fiche du guide, ouverte par le bas comme une feuille iOS. Glisser vers le bas ou toucher le fond la ferme.
import { useRef, useState, type CSSProperties } from 'react';
import { FONT, PrimaryButton } from '../ui';
import type { GuideTopic } from '../guide';
import { t } from '../lib/i18n';

const text: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', lineHeight: '22px' };

export default function GuideSheet({ topic, onClose, onDone }: { topic: GuideTopic; onClose: () => void; onDone: () => void }) {
  const [closing, setClosing] = useState(false);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const [sources, setSources] = useState(false);

  const close = (then: () => void) => { setClosing(true); window.setTimeout(then, 260); };

  // glisser la poignée (ou la fiche quand elle est en haut) vers le bas pour fermer
  const onTouchStart = (e: React.TouchEvent) => { start.current = (body.current?.scrollTop ?? 0) <= 0 ? e.touches[0].clientY : null; };
  const onTouchMove = (e: React.TouchEvent) => { if (start.current !== null) setDrag(Math.max(0, e.touches[0].clientY - start.current)); };
  const onTouchEnd = () => { if (drag > 120) close(onClose); else setDrag(0); start.current = null; };

  return (
    <div style={{ inset: 0, position: 'absolute', zIndex: 40 }}>
      <div
        onClick={() => close(onClose)}
        style={{ backgroundColor: '#0A0A1466', inset: 0, opacity: closing ? 0 : 1, position: 'absolute', transition: 'opacity 0.26s' }}
        className={closing ? undefined : 'fade-in'}
      />
      <div
        className={closing ? undefined : 'sheet-up'}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{
          backgroundColor: '#FFFFFF', borderRadius: '28px 28px 0 0', bottom: 0, boxShadow: '0 -10px 40px -20px #1E1E3C66', display: 'flex', flexDirection: 'column',
          height: '86%', left: 0, position: 'absolute', right: 0,
          transform: closing ? 'translateY(100%)' : `translateY(${drag}px)`, transition: drag && !closing ? 'none' : 'transform 0.26s cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        <div style={{ backgroundColor: '#D9DAE6', borderRadius: '999px', flexShrink: 0, height: '5px', margin: '10px auto 0', width: '40px' }} />
        <div ref={body} className="hub-scroll" style={{ display: 'flex', flex: '1 1 0%', flexDirection: 'column', gap: '18px', minHeight: 0, overflowY: 'auto', padding: '16px 22px 24px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontSize: '34px', lineHeight: '40px' }}>{topic.emoji}</div>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '24px', fontWeight: 800, lineHeight: '30px' }}>{topic.title}</div>
            <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '19px' }}>{topic.sub} · {topic.minutes} {t('min de lecture', 'min read')}</div>
          </div>
          {topic.sections.map((s) => (
            <div key={s.heading} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '16px', fontWeight: 800, lineHeight: '21px' }}>{s.heading}</div>
              {s.bullets && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {s.bullets.map((b) => (
                    <div key={b} style={{ alignItems: 'start', display: 'flex', gap: '10px' }}>
                      <div style={{ backgroundColor: '#5B5BF0', borderRadius: '999px', flexShrink: 0, height: '6px', marginTop: '8px', width: '6px' }} />
                      <div style={text}>{b}</div>
                    </div>
                  ))}
                </div>
              )}
              {s.text && <div style={text}>{s.text}</div>}
            </div>
          ))}
          <button className="tap" onClick={() => setSources((v) => !v)} style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '13px', fontWeight: 600, textAlign: 'left' }}>
            {sources ? t('Masquer les sources', 'Hide sources') : `${t('Sources', 'Sources')} (${topic.sources.length}) ›`}
          </button>
          {sources && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '-10px' }}>
              {topic.sources.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer" style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '13px', lineHeight: '18px' }}>{s.label}</a>
              ))}
            </div>
          )}
          <div style={{ color: '#8A8DA8', fontFamily: FONT, fontSize: '12px', lineHeight: '17px' }}>
            {t('Ces fiches t’aident à comprendre. Pour ton traitement, suis ce que ton médecin t’a indiqué.', 'These topics help you understand. For your treatment, follow what your doctor told you.')}
          </div>
        </div>
        <div style={{ flexShrink: 0, padding: '8px 22px 34px' }}>
          <PrimaryButton onClick={() => close(onDone)}>{t('J’ai compris', 'Got it')}</PrimaryButton>
        </div>
      </div>
    </div>
  );
}
