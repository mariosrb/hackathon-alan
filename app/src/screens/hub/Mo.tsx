// 15 · Mon diabète · Mo (chat)
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ChatMsg, Nav } from '../../store';
import { FONT, Img } from '../../ui';
import { IMG, moAnswers, moDefault, USER } from '../../data';
import { chat } from '../../api';
import { lang, t } from '../../lib/i18n';

// Phrases que Mo met en valeur (cloche, gras), dans les deux langues : le texte peut venir du backend
const BELLS = ['Je te préviens si ça ne redescend pas.', 'I’ll let you know if it doesn’t come down.'];
const BOLDS = ['Non, pas sur un pic court après un repas.', 'No, not for a short peak after a meal.'];

// Premier message : ce que Mo dit de la courbe en ce moment (backend), puis la porte ouverte.
const seed = (headline?: string): ChatMsg[] => [
  {
    from: 'mo',
    text: t(
      `Salut ${USER.firstName} ! ${headline ?? 'Je regarde ta courbe.'} Une question là-dessus, ou sur autre chose ?`,
      `Hi ${USER.firstName}! ${headline ?? 'I’m looking at your curve.'} A question about that, or about something else?`,
    ),
  },
];

// Suggestions : libellé affiché → question envoyée à Mo
const chips = () => [
  { id: 'sport', label: t('Et si je fais du sport ce soir ?', 'What if I exercise tonight?') },
  { id: 'matin', label: t('Pourquoi le matin ?', 'Why in the morning?') },
];

const answerFor = (text: string) => {
  const chip = chips().find((c) => c.label === text);
  return moAnswers()[chip ? chip.id : text] ?? moDefault();
};

// Vrai Mo : le backend répond avec Claude et la glycémie en direct. Les réponses écrites d'avance restent en
// secours, pour que la démo marche même si le backend ou Claude ne répond pas.
// Mo answers in several short bubbles (like the real Mo), shown one after the other
const BUBBLE_DELAY_MS = 700;
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const askMo = async (userId: string, history: ChatMsg[]): Promise<string[]> => {
  const res = await chat.send(userId, history, USER.firstName);
  return res.bubbles?.length ? res.bubbles : [res.reply];
};

const moBubble: CSSProperties = {
  backgroundColor: '#F1F1FE', borderBottomLeftRadius: '6px', borderBottomRightRadius: '20px', borderTopLeftRadius: '20px', borderTopRightRadius: '20px',
  maxWidth: '280px', paddingBlock: '12px', paddingInline: '14px',
};
const msgText: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', lineHeight: '21px' };

function MoMsg({ text }: { text: string }) {
  const BELL = BELLS.find((b) => text.endsWith(b));
  const hasBell = !!BELL;
  const body = BELL ? text.slice(0, -BELL.length).trim() : text;
  const BOLD = BOLDS.find((b) => body.startsWith(b));
  const bold = !!BOLD;
  return (
    <div className="rise" style={{ alignItems: 'end', display: 'flex', gap: '8px' }}>
      <Img src={IMG.moAvatar} w={32} h={32} />
      <div style={{ ...moBubble, display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={msgText}>
          {bold ? (
            <>
              <span style={{ fontWeight: 700 }}>{BOLD}</span>
              {body.slice(BOLD!.length)}
            </>
          ) : (
            body
          )}
        </div>
        {hasBell && (
          <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: '14px', display: 'flex', gap: '8px', paddingBlock: '8px', paddingInline: '10px' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" fill="none" stroke="#5B5BF0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '13px', fontWeight: 600, lineHeight: '16px' }}>{BELL}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function MeMsg({ text }: { text: string }) {
  return (
    <div className="rise" style={{ display: 'flex', justifyContent: 'end' }}>
      <div
        style={{
          backgroundColor: '#5B5BF0', borderBottomLeftRadius: '20px', borderBottomRightRadius: '6px', borderTopLeftRadius: '20px', borderTopRightRadius: '20px',
          maxWidth: '250px', paddingBlock: '12px', paddingInline: '14px',
        }}
      >
        <div style={{ ...msgText, color: '#FFFFFF' }}>{text}</div>
      </div>
    </div>
  );
}

function Typing() {
  return (
    <div className="rise" style={{ alignItems: 'end', display: 'flex', gap: '8px' }}>
      <Img src={IMG.moAvatar} w={32} h={32} />
      <div style={{ ...moBubble, alignItems: 'center', display: 'flex', gap: '5px', height: '45px' }} aria-label={t('Mo écrit…', 'Mo is typing…')}>
        {[0, 1, 2].map((k) => (
          <div key={k} className="wave" style={{ backgroundColor: '#5B5BF0', borderRadius: '999px', height: '7px', width: '7px', ['--i' as string]: k } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

type SpeechRec = { lang: string; interimResults: boolean; onresult: (e: any) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };

export default function Mo({ nav }: { nav: Nav }) {
  const SEED = seed(nav.state.status?.mo.message);
  const msgs = nav.state.chat.length ? nav.state.chat : SEED;
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: first.current ? 'auto' : 'smooth' });
    first.current = false;
  }, [msgs.length, typing]);

  useEffect(() => () => recRef.current?.stop(), []);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || typing) return;
    setDraft('');
    const base = nav.state.chat.length ? nav.state.chat : SEED;
    const next: ChatMsg[] = [...base, { from: 'me', text: q }];
    nav.set({ chat: next });
    setTyping(true);
    // le message d'accueil n'est pas envoyé : la conversation envoyée commence par la première question
    // toute la conversation, y compris le message de Mo qui l'ouvre (le backend sait commencer par Mo)
    const history = next;
    let bubbles: string[];
    try {
      bubbles = await askMo(nav.state.connection?.userId ?? 'me', history);
    } catch (err) {
      console.warn('[Mo] chat backend unreachable, scripted answer used:', err);
      nav.toast(t('Mo est hors ligne : réponse de secours', 'Mo is offline: backup answer'));
      bubbles = [answerFor(q)];
    }
    for (const [k, text] of bubbles.entries()) {
      if (k > 0) await wait(BUBBLE_DELAY_MS);
      nav.set((s) => ({ chat: [...(s.chat.length ? s.chat : SEED), { from: 'mo', text }] }));
    }
    setTyping(false);
  };

  const mic = () => {
    if (listening) { recRef.current?.stop(); return; }
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) { nav.toast(t('La dictée vocale n’est pas disponible ici', 'Voice dictation isn’t available here')); return; }
    const rec: SpeechRec = new Ctor();
    rec.lang = lang() === 'en' ? 'en-US' : 'fr-FR';
    rec.interimResults = true;
    rec.onresult = (e: any) => {
      const r = e.results[e.results.length - 1];
      const t = r[0].transcript as string;
      setDraft(t);
      if (r.isFinal) { rec.stop(); send(t); }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); nav.toast(t('Je n’ai pas bien entendu, réessaie', 'I didn’t quite catch that, try again')); };
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch { nav.toast(t('La dictée vocale n’est pas disponible ici', 'Voice dictation isn’t available here')); }
  };

  const hasText = draft.trim().length > 0;

  return (
    <>
      <style>{'.mo-input::placeholder{color:#8A97AE;opacity:1}.mo-list::-webkit-scrollbar{display:none}'}</style>
      <div ref={listRef} className="mo-list" style={{ flex: '1 1 0%', marginBottom: '216px', minHeight: 0, overflowY: 'auto', scrollbarWidth: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '4px', paddingInline: '15px', paddingTop: '16px' }}>
          {msgs.map((m, k) => (m.from === 'mo' ? <MoMsg key={k} text={m.text} /> : <MeMsg key={k} text={m.text} />))}
          {typing && <Typing />}
        </div>
      </div>

      <div style={{ bottom: '108px', display: 'flex', flexDirection: 'column', gap: '10px', left: '15px', position: 'absolute', width: '360px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          {chips().map((c) => (
            <button
              key={c.label}
              className="tap"
              onClick={() => send(c.label)}
              style={{ backgroundColor: '#FFFFFF', borderColor: '#E3E4F0', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1px', paddingBlock: '8px', paddingInline: '12px' }}
            >
              <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '13px', fontWeight: 600, lineHeight: '16px' }}>{c.label}</div>
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); send(draft); }}
          style={{
            alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#E3E4F0', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1px',
            boxShadow: '#1E1E3C40 0px 8px 20px -12px', display: 'flex', flexShrink: 0, gap: '10px', height: '54px', margin: 0, paddingLeft: '16px', paddingRight: '6px',
          }}
        >
          <input
            className="mo-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={listening ? t('Je t’écoute…', 'I’m listening…') : t('Écris ou parle à Mo…', 'Type or talk to Mo…')}
            aria-label={t('Message à Mo', 'Message to Mo')}
            style={{
              background: 'transparent', border: 0, color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '15px', lineHeight: '18px', minWidth: 0,
              outline: 'none', padding: 0,
            }}
          />
          <button
            className="tap"
            type={hasText ? 'submit' : 'button'}
            onClick={hasText ? undefined : mic}
            aria-label={hasText ? t('Envoyer', 'Send') : t('Parler à Mo', 'Talk to Mo')}
            style={{
              alignItems: 'center', backgroundColor: listening ? '#C2621F' : '#5B5BF0', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '42px',
              justifyContent: 'center', width: '42px',
            }}
          >
            {hasText ? (
              <svg width="18" height="18" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
                <path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
                <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        </form>
      </div>
    </>
  );
}
