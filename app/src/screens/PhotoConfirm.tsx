// 11 · Mo confirme le repas (Paper YZ-1) : aliments vus sur la photo, quantités à corriger, confirmation.
import { useState, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';
import { meals, type MealDraft, type MealItem } from '../api';
import QtySheet from '../components/QtySheet';
import { dictate } from '../lib/speech';
import { ensureUser } from '../session';
import { t, lang } from '../lib/i18n';

const tag: CSSProperties = { backgroundColor: '#FFFFFFEB', borderRadius: '999px', paddingBlock: '5px', paddingInline: '10px', position: 'absolute', transform: 'translate(-50%, -50%)', whiteSpace: 'nowrap' };
const tagText: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' };

const BOX_W = 360; // cadre photo : 390 - 2 × 15
const BOX_H = 190;

// Les étiquettes sont en % de la photo entière ; la photo est recadrée (cover) dans le cadre.
function tagPosition(x: number, y: number, photo: { width: number; height: number }) {
  const scale = Math.max(BOX_W / photo.width, BOX_H / photo.height);
  const w = photo.width * scale;
  const h = photo.height * scale;
  const left = (BOX_W - w) / 2 + (x / 100) * w;
  const top = (BOX_H - h) / 2 + (y / 100) * h;
  const inside = left > 20 && left < BOX_W - 20 && top > 12 && top < BOX_H - 12;
  return inside ? { left, top } : null;
}

export default function PhotoConfirm({ nav }: ScreenProps) {
  const { draft, photoUrl } = nav.state;
  const [listening, setListening] = useState(false);
  const [editing, setEditing] = useState<MealItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const noted = t('C’est noté…', 'Got it…');

  const run = async (label: string, work: () => Promise<MealDraft>) => {
    setBusy(label);
    try {
      nav.set({ draft: await work() });
    } catch (e) {
      nav.toast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!draft) {
    return (
      <ScreenRoot>
        <StatusBar />
        <TopBar title={t('Mon repas', 'My meal')} onBack={() => nav.back()} />
        <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '16px', padding: '40px 30px', textAlign: 'center' }}>{t('Prends ton assiette en photo pour commencer.', 'Take a photo of your plate to get started.')}</div>
        <div style={{ padding: '0 22px' }}><PrimaryButton onClick={() => nav.go('photo')}>{t('Prendre une photo', 'Take a photo')}</PrimaryButton></div>
      </ScreenRoot>
    );
  }

  const speak = async () => {
    const text = await dictate(t('Qu’as-tu oublié ? (ex. « j’ai aussi bu un coca »)', 'What did you forget? (e.g. “I also had a cola”)'), setListening);
    if (text) run(`« ${text} »`, () => meals.voice(draft.id, text));
  };

  const confirm = async () => {
    setBusy(noted);
    try {
      const userId = await ensureUser(nav);
      const result = await meals.confirm(userId, draft.id);
      nav.set((s) => ({ lastMeal: result, draft: undefined, photos: photoUrl ? { ...s.photos, [draft.id]: photoUrl } : s.photos }));
      nav.go('photo-resultat');
    } catch (e) {
      nav.toast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const hasItems = draft.items.length > 0;

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title={t('Mon repas', 'My meal')} onBack={() => nav.back()} />
      <div className="rise" style={{ borderRadius: '24px', display: 'flex', flexShrink: 0, height: `${BOX_H}px`, marginLeft: '15px', marginRight: '15px', marginTop: '10px', minHeight: '0px', overflow: 'clip', position: 'relative', backgroundColor: '#F1F1FE' }}>
        {photoUrl ? (
          <div style={{ backgroundImage: `url(${photoUrl})`, backgroundPosition: '50%', backgroundSize: 'cover', flexShrink: 0, height: `${BOX_H}px`, width: '100%' }} />
        ) : (
          <div style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center', width: '100%' }}>
            <Img src={IMG.moAvatar} w={56} h={56} />
            <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '14px' }}>{t('Repas décrit à la voix', 'Meal described by voice')}</div>
          </div>
        )}
        {photoUrl && draft.photo && draft.items.map((it, k) => {
          const pos = it.tag && tagPosition(it.tag.x, it.tag.y, draft.photo!);
          if (!pos || !it.tag) return null;
          return (
            <div key={it.id} className="pop" style={{ ...tag, '--i': k + 2, left: `${pos.left}px`, top: `${pos.top}px` } as CSSProperties}>
              <div style={tagText}>{(lang() === 'en' && it.tag.label_en) || it.tag.label}</div>
            </div>
          );
        })}
      </div>
      <div className="rise" style={{ '--i': 1, alignItems: 'center', display: 'flex', gap: '12px', paddingInline: '20px', paddingTop: '20px' } as CSSProperties}>
        <Img src={IMG.moAvatar} w={48} h={48} />
        <div style={{ backgroundColor: '#F1F1FE', borderBottomLeftRadius: '20px', borderBottomRightRadius: '20px', borderTopLeftRadius: '6px', borderTopRightRadius: '20px', flexBasis: '0%', flexGrow: 1, paddingBlock: '12px', paddingInline: '16px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '22px', whiteSpace: 'pre-wrap' }}>{draft.mo.message}</div>
        </div>
      </div>
      {hasItems && (
        <div className="rise" style={{ '--i': 2, backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column', marginLeft: '15px', marginRight: '15px', marginTop: '16px', maxHeight: '220px', overflowY: 'auto', paddingBlock: '4px', paddingInline: '16px' } as CSSProperties}>
          {draft.items.map((f, i) => (
            <div
              key={f.id}
              style={{
                alignItems: 'center', display: 'flex', flexShrink: 0, gap: '12px', minHeight: '54px',
                ...(i < draft.items.length - 1 ? { borderBottomColor: '#EEF0F7', borderBottomStyle: 'solid', borderBottomWidth: '1px' } : {}),
              }}
            >
              <div style={{ color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '20px' }}>
                {(lang() === 'en' && f.name_en) || f.name}
                {f.confidence === 'faible' && !f.user_set && <span style={{ color: '#C2621F', fontSize: '12px', fontWeight: 700 }}> · {t('à vérifier', 'to check')}</span>}
              </div>
              <button className="tap" onClick={() => setEditing(f)} style={{ backgroundColor: '#FFFFFF', borderColor: '#E3E4F0', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1px', flexShrink: 0, paddingBlock: '5px', paddingInline: '12px' }}>
                <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 600, lineHeight: '18px' }}>{f.grams_display}</div>
              </button>
            </div>
          ))}
        </div>
      )}
      {hasItems && (
        <div style={{ display: 'flex', justifyContent: 'space-between', paddingInline: '20px', paddingTop: '12px' }}>
          <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>{draft.edit_hint}</div>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '14px', fontWeight: 700, lineHeight: '18px' }}>{draft.totals.carbs_display.replace(' de glucides', '').replace(' of carbs', '')}</div>
        </div>
      )}
      <div style={{ bottom: '34px', display: 'flex', flexDirection: 'column', gap: '10px', left: '22px', position: 'absolute', width: '346px' }}>
        <PrimaryButton onClick={confirm} disabled={!hasItems || !!busy} style={{ width: '346px' }}>{busy === noted ? busy : t('Oui, c’est ça', 'Yes, that’s right')}</PrimaryButton>
        <button
          className="tap"
          onClick={speak}
          disabled={listening || !!busy}
          style={{ alignItems: 'center', backgroundColor: hasItems ? '#FFFFFF' : '#EEEEFE', borderColor: '#D9D9F7', borderRadius: '18px', borderStyle: 'solid', borderWidth: '1.5px', display: 'flex', flexShrink: 0, gap: '10px', height: '56px', justifyContent: 'center', width: '346px' }}
        >
          <svg className={listening || busy ? 'wave' : undefined} width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="#5B5BF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="#5B5BF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '17px', fontWeight: 600, lineHeight: '22px' }}>
            {busy && busy !== noted ? t('Mo t’écoute…', 'Mo is listening…') : listening ? t('Je t’écoute…', 'I’m listening…') : hasItems ? t('J’ai oublié un truc, je le dis', 'I forgot something, I’ll say it') : t('Je dis ce qu’il y a dedans', 'I’ll say what’s in it')}
          </div>
        </button>
      </div>
      {editing && (
        <QtySheet
          item={editing}
          busy={!!busy}
          onClose={() => setEditing(null)}
          onSave={async (g) => { await run('…', () => meals.setGrams(draft.id, editing.id, g)); setEditing(null); }}
          onRemove={async () => { await run('…', () => meals.removeItem(draft.id, editing.id)); setEditing(null); }}
        />
      )}
    </ScreenRoot>
  );
}
