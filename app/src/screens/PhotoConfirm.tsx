// 11 · Mo confirme le repas (Paper YZ-1)
import { useState, type CSSProperties } from 'react';
import type { Food, ScreenProps } from '../store';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { DETECTED_FOODS, IMG } from '../data';

const tag: CSSProperties = { backgroundColor: '#FFFFFFEB', borderRadius: '999px', paddingBlock: '5px', paddingInline: '10px', position: 'absolute' };
const tagText: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' };

// Quantité d'origine (pour boucler à 2× puis revenir)
const baseQty = (f: Food) => (f as Food & { base?: number }).base ?? DETECTED_FOODS.find((d) => d.id === f.id)?.qty ?? f.qty;

function nextQty(f: Food) {
  const base = baseQty(f);
  const step = base > 50 ? 20 : 5;
  const n = f.qty + step;
  return n > base * 2 ? base : n;
}

export default function PhotoConfirm({ nav }: ScreenProps) {
  const { foods, photoUrl } = nav.state;
  const photo = photoUrl ?? IMG.pasta;
  const [listening, setListening] = useState(false);

  const bump = (id: string) =>
    nav.set((s) => ({ foods: s.foods.map((f) => (f.id === id ? { ...f, qty: nextQty(f) } : f)) }));

  const addFood = (name: string, qty: number) =>
    nav.set((s) => ({ foods: [...s.foods, { id: `${name}-${Date.now()}`, name, qty, unit: 'g', base: qty } as Food] }));

  const fallback = () => {
    nav.set((s) => (s.foods.some((f) => f.id === 'salade') ? {} : { foods: [...s.foods, { id: 'salade', name: 'Salade verte', qty: 60, unit: 'g', base: 60 } as Food] }));
    nav.toast('Ajouté : salade verte');
  };

  const speak = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return fallback();
    try {
      const rec = new SR();
      rec.lang = 'fr-FR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      let done = false;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (e: any) => {
        done = true;
        const text: string = (e.results?.[0]?.[0]?.transcript ?? '').trim();
        if (!text) return fallback();
        const name = text.charAt(0).toUpperCase() + text.slice(1);
        addFood(name, 30);
        nav.toast(`Ajouté : ${text}`);
      };
      rec.onerror = () => {
        if (!done) { done = true; fallback(); }
      };
      rec.onend = () => {
        setListening(false);
        if (!done) { done = true; fallback(); }
      };
      setListening(true);
      nav.toast('Je t’écoute…');
      rec.start();
    } catch {
      setListening(false);
      fallback();
    }
  };

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title="Mon repas" onBack={() => nav.back()} />
      <div className="rise" style={{ borderRadius: '24px', display: 'flex', flexShrink: 0, height: '190px', marginLeft: '15px', marginRight: '15px', marginTop: '10px', minHeight: '0px', overflow: 'clip', position: 'relative' }}>
        <div style={{ backgroundImage: `url(${photo})`, backgroundPosition: '50%', backgroundSize: 'cover', flexShrink: 0, height: '190px', width: '100%' }} />
        {!photoUrl && (
          <>
            <div className="pop" style={{ ...tag, '--i': 2, left: '150px', top: '70px' } as CSSProperties}><div style={tagText}>Penne</div></div>
            <div className="pop" style={{ ...tag, '--i': 3, left: '40px', top: '130px' } as CSSProperties}><div style={tagText}>Bolognaise</div></div>
            <div className="pop" style={{ ...tag, '--i': 4, left: '240px', top: '30px' } as CSSProperties}><div style={tagText}>Parmesan</div></div>
          </>
        )}
      </div>
      <div className="rise" style={{ '--i': 1, alignItems: 'center', display: 'flex', gap: '12px', paddingInline: '20px', paddingTop: '20px' } as CSSProperties}>
        <Img src={IMG.moAvatar} w={48} h={48} />
        <div style={{ backgroundColor: '#F1F1FE', borderBottomLeftRadius: '20px', borderBottomRightRadius: '20px', borderTopLeftRadius: '6px', borderTopRightRadius: '20px', flexBasis: '0%', flexGrow: 1, paddingBlock: '12px', paddingInline: '16px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '22px', whiteSpace: 'pre-wrap' }}>
            Voilà ce que je vois.<br />Tu confirmes ?
          </div>
        </div>
      </div>
      <div className="rise" style={{ '--i': 2, backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column', marginLeft: '15px', marginRight: '15px', marginTop: '16px', paddingBlock: '4px', paddingInline: '16px' } as CSSProperties}>
        {foods.map((f, i) => (
          <div
            key={f.id}
            style={{
              alignItems: 'center', display: 'flex', flexShrink: 0, gap: '12px', height: '54px',
              ...(i < foods.length - 1 ? { borderBottomColor: '#EEF0F7', borderBottomStyle: 'solid', borderBottomWidth: '1px' } : {}),
            }}
          >
            <div style={{ color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '16px', fontWeight: 600, lineHeight: '20px' }}>{f.name}</div>
            <button className="tap" onClick={() => bump(f.id)} style={{ backgroundColor: '#FFFFFF', borderColor: '#E3E4F0', borderRadius: '999px', borderStyle: 'solid', borderWidth: '1px', paddingBlock: '5px', paddingInline: '12px' }}>
              <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '14px', fontWeight: 600, lineHeight: '18px' }}>~ {f.qty} {f.unit}</div>
            </button>
          </div>
        ))}
      </div>
      <div style={{ paddingInline: '20px', paddingTop: '12px' }}>
        <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>Touche une quantité pour la modifier</div>
      </div>
      <div style={{ bottom: '34px', display: 'flex', flexDirection: 'column', gap: '10px', left: '22px', position: 'absolute', width: '346px' }}>
        <PrimaryButton onClick={() => nav.go('photo-resultat')} style={{ width: '346px' }}>Oui, c’est ça</PrimaryButton>
        <button
          className="tap"
          onClick={speak}
          disabled={listening}
          style={{ alignItems: 'center', backgroundColor: '#FFFFFF', borderColor: '#D9D9F7', borderRadius: '18px', borderStyle: 'solid', borderWidth: '1.5px', display: 'flex', flexShrink: 0, gap: '10px', height: '56px', justifyContent: 'center', width: '346px' }}
        >
          <svg className={listening ? 'wave' : undefined} width="20" height="20" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="#5B5BF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="#5B5BF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '17px', fontWeight: 600, lineHeight: '22px' }}>J’ai oublié un truc, je le dis</div>
        </button>
      </div>
    </ScreenRoot>
  );
}
