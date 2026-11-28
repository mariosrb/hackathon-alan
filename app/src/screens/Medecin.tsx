// 17 · Parler à un médecin Alan : d'abord l'accord pour partager ses données (on montre exactement quoi),
// puis la messagerie avec l'équipe médicale. Le médecin reçoit un dossier figé (backend/glyco/doctor.py).
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { FONT, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { doctor, type DoctorMessage, type DoctorState, type DoctorSummary } from '../api';
import { StethoscopeIcon } from './Hub';
import { haptic } from '../lib/native';
import { t } from '../lib/i18n';
import { hm, toDate } from '../lib/time';

const card: CSSProperties = { backgroundColor: '#FAFAFE', border: '1px solid #EEF0F7', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '10px', padding: '16px' };
const text: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', lineHeight: '21px' };
const muted: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '13px', lineHeight: '18px' };

export default function Medecin({ nav }: ScreenProps) {
  const userId = nav.state.connection?.userId;
  const [state, setState] = useState<DoctorState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    doctor.state(userId).then(setState).catch((e: Error) => setError(e.message));
  }, [userId]);

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title={t('Médecin Alan', 'Alan doctor')} onBack={() => nav.back()} />
      {!userId ? (
        <Centered>{t('Connecte d’abord ton capteur : le médecin a besoin de ta courbe pour t’aider.', 'Connect your sensor first: the doctor needs your curve to help you.')}</Centered>
      ) : error ? (
        <Centered>{error}</Centered>
      ) : !state ? (
        <Centered>{t('Je prépare ton dossier…', 'Getting your file ready…')}</Centered>
      ) : state.share ? (
        <Conversation nav={nav} userId={userId} state={state} onMessages={(messages) => setState({ ...state, messages })} />
      ) : (
        <Consent userId={userId} state={state} onShared={(s) => { setState(s); haptic.success(); }} onError={nav.toast} />
      )}
    </ScreenRoot>
  );
}

function Centered({ children }: { children: string }) {
  return <div style={{ ...text, color: '#55586F', padding: '120px 36px 0', textAlign: 'center' }}>{children}</div>;
}

// ---------- Avant : ce qu'on partage, et l'accord explicite ----------
function Consent({ userId, state, onShared, onError }: { userId: string; state: DoctorState; onShared: (s: DoctorState) => void; onError: (m: string) => void }) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const { preview } = state;

  const share = async () => {
    setBusy(true);
    try {
      const r = await doctor.share(userId, preview.days);
      onShared({ ...state, share: { share_id: r.share_id, shared_at: r.shared_at }, messages: r.messages });
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hub-scroll" style={{ display: 'flex', flex: '1 1 0%', flexDirection: 'column', gap: '12px', minHeight: 0, overflowY: 'auto', padding: '8px 18px 40px' }}>
      <div className="rise" style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '10px', padding: '6px 6px 4px', textAlign: 'center' }}>
        <div style={{ alignItems: 'center', backgroundColor: '#EEF1FF', borderRadius: '999px', display: 'flex', height: '64px', justifyContent: 'center', width: '64px' }}>
          <StethoscopeIcon size={30} />
        </div>
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '24px', fontWeight: 800, lineHeight: '30px' }}>{t('Parle à un médecin Alan', 'Talk to an Alan doctor')}</div>
        <div style={{ ...text, color: '#55586F' }}>{t('Des médecins de l’équipe Alan te répondent par message, 7 j/7. Avec tes données, ils comprennent tout de suite ta situation.', 'Doctors from the Alan team reply by message, 7 days a week. With your data, they understand your situation right away.')}</div>
      </div>

      <div className="rise" style={{ ...card, ['--i' as string]: 1 } as CSSProperties}>
        <div style={{ ...text, fontWeight: 800 }}>{t(`Ce que tu partages · ${preview.days} derniers jours`, `What you’re sharing · last ${preview.days} days`)}</div>
        {preview.what.map((w) => (
          <div key={w} style={{ alignItems: 'start', display: 'flex', gap: '10px' }}>
            <Check />
            <div style={text}>{w}</div>
          </div>
        ))}
        <SummaryRow s={preview.summary} />
      </div>

      <button
        className="tap rise"
        onClick={() => setAgreed((a) => !a)}
        role="checkbox"
        aria-checked={agreed}
        style={{ ...card, alignItems: 'start', flexDirection: 'row', gap: '12px', ['--i' as string]: 2 } as CSSProperties}
      >
        <div style={{ alignItems: 'center', backgroundColor: agreed ? '#5B5BF0' : '#FFFFFF', border: `2px solid ${agreed ? '#5B5BF0' : '#C9CBE0'}`, borderRadius: '8px', display: 'flex', flexShrink: 0, height: '24px', justifyContent: 'center', marginTop: '1px', width: '24px' }}>
          {agreed && (
            <svg width="14" height="14" viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
        </div>
        <div style={{ ...text, fontSize: '14px', lineHeight: '20px' }}>
          {t('J’accepte de partager ces données de santé avec l’équipe médicale Alan, pour qu’elle me réponde. Elles restent couvertes par le secret médical.', 'I agree to share this health data with the Alan medical team so they can reply to me. It remains covered by medical confidentiality.')}
        </div>
      </button>

      <PrimaryButton disabled={!agreed || busy} onClick={share}>
        {busy ? t('Envoi de ton dossier…', 'Sending your file…') : t('Partager et écrire au médecin', 'Share and write to the doctor')}
      </PrimaryButton>
      <div style={{ ...muted, textAlign: 'center' }}>{t('En cas d’urgence, appelle le 15 (ou le 112).', 'In an emergency, call 112 (or your local emergency number).')}</div>
    </div>
  );
}

function SummaryRow({ s }: { s: DoctorSummary }) {
  const items: [string, string][] = [
    [t('Dans ta zone', 'In range'), s.in_range_pct === null ? '—' : `${Math.round(s.in_range_pct)} %`],
    [t('Moyenne', 'Average'), s.mean_mgdl === null ? '—' : `${s.mean_mgdl}`],
    [t('Hypos', 'Lows'), s.lows === null ? '—' : `${s.lows}`],
    [t('Repas', 'Meals'), `${s.meals}`],
  ];
  return (
    <div style={{ display: 'flex', gap: '6px', paddingTop: '4px' }}>
      {items.map(([label, value]) => (
        <div key={label} style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '1px', padding: '8px 10px' }}>
          <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '11px', fontWeight: 600, lineHeight: '14px' }}>{label}</div>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '17px', fontWeight: 800, lineHeight: '22px' }}>{value}</div>
        </div>
      ))}
    </div>
  );
}

function Check() {
  return (
    <div style={{ alignItems: 'center', backgroundColor: '#EAF7EE', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '22px', justifyContent: 'center', width: '22px' }}>
      <svg width="12" height="12" viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="#2E7D46" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
  );
}

// ---------- Après : la conversation avec l'équipe médicale ----------
function Conversation({ userId, state, onMessages }: { nav: ScreenProps['nav']; userId: string; state: DoctorState; onMessages: (m: DoctorMessage[]) => void }) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const share = state.share!;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [state.messages.length]);

  const send = async () => {
    const t = draft.trim();
    if (!t || sending) return;
    setSending(true);
    setDraft('');
    onMessages([...state.messages, { ts: new Date().toISOString(), sender: 'me', text: t, share_id: null }]);
    try {
      onMessages((await doctor.send(userId, t)).messages);
    } catch {
      setDraft(t);
    } finally {
      setSending(false);
    }
  };

  const sharedAt = toDate(share.shared_at);
  return (
    <>
      <a
        className="tap rise"
        href={doctor.viewUrl(share.share_id)}
        target="_blank"
        rel="noreferrer"
        style={{ alignItems: 'center', backgroundColor: '#EAF7EE', borderRadius: '16px', display: 'flex', gap: '10px', margin: '4px 15px 0', padding: '10px 14px', textDecoration: 'none' }}
      >
        <Check />
        <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          <div style={{ color: '#2E7D46', fontFamily: FONT, fontSize: '14px', fontWeight: 700, lineHeight: '18px' }}>{t(`Dossier partagé le ${sharedAt.getDate()}/${sharedAt.getMonth() + 1} à ${hm(share.shared_at)}`, `File shared on ${sharedAt.getMonth() + 1}/${sharedAt.getDate()} at ${hm(share.shared_at)}`)}</div>
          <div style={{ color: '#2E7D46', fontFamily: FONT, fontSize: '12px', lineHeight: '16px', opacity: 0.85 }}>{t('Voir ce que reçoit le médecin ›', 'See what the doctor receives ›')}</div>
        </div>
      </a>
      <div ref={listRef} className="hub-scroll" style={{ display: 'flex', flex: '1 1 0%', flexDirection: 'column', gap: '12px', minHeight: 0, overflowY: 'auto', padding: '14px 15px 110px' }}>
        {state.messages.map((m, k) => (m.sender === 'doctor' ? <DoctorMsg key={k} m={m} /> : <MeMsg key={k} text={m.text} />))}
      </div>
      <form
        onSubmit={(e) => { e.preventDefault(); send(); }}
        style={{
          alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #E3E4F0', borderRadius: '999px', bottom: '34px', boxShadow: '#1E1E3C40 0px 8px 20px -12px',
          display: 'flex', gap: '10px', height: '54px', left: '15px', margin: 0, paddingLeft: '18px', paddingRight: '6px', position: 'absolute', right: '15px',
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('Écris au médecin…', 'Write to the doctor…')}
          aria-label={t('Message au médecin', 'Message to the doctor')}
          style={{ background: 'transparent', border: 0, color: '#2B2B3A', flexGrow: 1, fontFamily: FONT, minWidth: 0, outline: 'none', padding: 0 }}
        />
        <button
          className="tap"
          type="submit"
          aria-label={t('Envoyer', 'Send')}
          disabled={!draft.trim() || sending}
          style={{ alignItems: 'center', backgroundColor: '#5B5BF0', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '42px', justifyContent: 'center', opacity: draft.trim() ? 1 : 0.4, width: '42px' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </form>
    </>
  );
}

function DoctorMsg({ m }: { m: DoctorMessage }) {
  return (
    <div className="rise" style={{ alignItems: 'end', display: 'flex', gap: '8px' }}>
      <div style={{ alignItems: 'center', backgroundColor: '#EEF1FF', borderRadius: '999px', display: 'flex', flexShrink: 0, height: '32px', justifyContent: 'center', width: '32px' }}>
        <StethoscopeIcon size={16} />
      </div>
      <div style={{ backgroundColor: '#F1F1FE', borderRadius: '20px 20px 20px 6px', display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '280px', padding: '12px 14px' }}>
        <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' }}>{t('Équipe médicale Alan', 'Alan medical team')} · {hm(m.ts)}</div>
        <div style={text}>{m.text}</div>
      </div>
    </div>
  );
}

function MeMsg({ text: t }: { text: string }) {
  return (
    <div className="rise" style={{ display: 'flex', justifyContent: 'end' }}>
      <div style={{ backgroundColor: '#5B5BF0', borderRadius: '20px 20px 6px 20px', maxWidth: '250px', padding: '12px 14px' }}>
        <div style={{ ...text, color: '#FFFFFF' }}>{t}</div>
      </div>
    </div>
  );
}
