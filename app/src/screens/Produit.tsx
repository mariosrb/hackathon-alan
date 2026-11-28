// Résultat d'un scan : une couleur pour la glycémie (vert / jaune / rouge), la phrase de Mo et ses raisons,
// les glucides de la portion (qu'on peut changer), et « Je le mange » qui l'ajoute à la prévision.
import { useState, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';
import { products, type ProductColor, type ScannedProduct } from '../api';
import { haptic } from '../lib/native';
import { t } from '../lib/i18n';

const COLORS: Record<ProductColor, { fg: string; bg: string; dot: string }> = {
  vert: { fg: '#2E7D46', bg: '#EAF7EE', dot: '#4CB86A' },
  jaune: { fg: '#9A6400', bg: '#FFF4D6', dot: '#F2B31C' },
  rouge: { fg: '#B3263A', bg: '#FDECEE', dot: '#D9475A' },
  gris: { fg: '#55586F', bg: '#F1F1F6', dot: '#A0A3B8' },
};
const speedLabel = (speed: string): string => ({
  rapide: t('Monte vite', 'Rises fast'),
  'modérée': t('Monte modérément', 'Rises moderately'),
  lente: t('Monte doucement', 'Rises slowly'),
} as Record<string, string>)[speed] ?? '';
const text: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', lineHeight: '21px' };
const g = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${Math.round(v)} g`);

export default function Produit({ nav }: ScreenProps) {
  const [p, setP] = useState<ScannedProduct | undefined>(nav.state.product);
  const [loading, setLoading] = useState(false);
  const [logged, setLogged] = useState(false);
  const [noImage, setNoImage] = useState(false);
  const userId = nav.state.connection?.userId;

  if (!p) {
    return (
      <ScreenRoot>
        <StatusBar />
        <TopBar title={t('Produit', 'Product')} onBack={() => nav.back()} />
        <div style={{ ...text, color: '#55586F', padding: '120px 36px', textAlign: 'center' }}>{t('Aucun produit scanné.', 'No product scanned.')}</div>
      </ScreenRoot>
    );
  }

  const c = COLORS[p.rating.color] ?? COLORS.gris;

  const choosePortion = async (amount: number) => {
    if (amount === p.portion.amount || loading) return;
    setLoading(true);
    try {
      const glucose = nav.state.status?.forecast?.current?.glucose_mgdl;
      const next = await products.scan(p.barcode, { portion: amount, glucose_mgdl: glucose ?? undefined });
      haptic.tap();
      setP(next);
      nav.set({ product: next });
    } catch (e) {
      nav.toast((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const eat = async () => {
    if (!userId) { nav.toast(t('Connecte d’abord ton capteur', 'Connect your sensor first')); return; }
    try {
      await products.logAsMeal(userId, p);
      setLogged(true);
      haptic.success();
      nav.toast(t('C’est noté, j’en tiens compte dans ta prévision', 'Got it, I’ll factor it into your forecast'));
    } catch (e) {
      nav.toast((e as Error).message);
    }
  };

  const scanAgain = () => { nav.set({ product: undefined }); nav.back(); };

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title={t('Produit', 'Product')} onBack={() => nav.back()} />
      <div className="hub-scroll" style={{ display: 'flex', flex: '1 1 0%', flexDirection: 'column', gap: '12px', minHeight: 0, overflowY: 'auto', padding: '6px 15px 170px' }}>
        {/* le produit */}
        <div className="rise" style={{ alignItems: 'center', display: 'flex', gap: '14px', paddingInline: '4px' }}>
          <div style={{ alignItems: 'center', backgroundColor: '#FFFFFF', border: '1px solid #EEF0F7', borderRadius: '18px', display: 'flex', flexShrink: 0, height: '76px', justifyContent: 'center', overflow: 'hidden', width: '76px' }}>
            {p.image_url && !noImage ? <img src={p.image_url} alt="" onError={() => setNoImage(true)} style={{ height: '100%', objectFit: 'contain', width: '100%' }} /> : <div style={{ fontSize: '30px' }}>🛒</div>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', fontWeight: 800, lineHeight: '25px' }}>{p.name}</div>
            <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>{[p.brand, p.quantity].filter(Boolean).join(' · ')}</div>
          </div>
        </div>

        {/* le verdict pour la glycémie */}
        <div className="rise" style={{ backgroundColor: c.bg, borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '10px', padding: '16px', ['--i' as string]: 1 } as CSSProperties}>
          <div style={{ alignItems: 'center', display: 'flex', gap: '10px' }}>
            <div style={{ backgroundColor: c.dot, borderRadius: '999px', boxShadow: `0 0 0 5px ${c.dot}33`, flexShrink: 0, height: '18px', width: '18px' }} />
            <div style={{ color: c.fg, fontFamily: FONT, fontSize: '22px', fontWeight: 800, lineHeight: '26px' }}>{p.rating.label}</div>
            {p.rating.speed && <div style={{ color: c.fg, fontFamily: FONT, fontSize: '12px', fontWeight: 700, marginLeft: 'auto', opacity: 0.85 }}>{speedLabel(p.rating.speed)}</div>}
          </div>
          <div style={{ alignItems: 'start', display: 'flex', gap: '10px' }}>
            <Img src={IMG.moAvatar} w={28} h={28} />
            <div style={{ ...text, fontWeight: 600 }}>{p.rating.headline}</div>
          </div>
          {p.rating.reasons.map((r) => (
            <div key={r} style={{ alignItems: 'start', display: 'flex', gap: '10px', paddingLeft: '4px' }}>
              <div style={{ backgroundColor: c.fg, borderRadius: '999px', flexShrink: 0, height: '5px', marginTop: '8px', opacity: 0.6, width: '5px' }} />
              <div style={{ ...text, color: '#3A3C4E', fontSize: '14px', lineHeight: '20px' }}>{r}</div>
            </div>
          ))}
        </div>

        {p.rating.hypo_tip && (
          <div className="rise" style={{ backgroundColor: '#D9475A', borderRadius: '20px', color: '#FFFFFF', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '21px', padding: '14px 16px' }}>
            🍬 {p.rating.hypo_tip}
          </div>
        )}

        {/* la portion et ses glucides */}
        <div className="rise" style={{ backgroundColor: '#FAFAFE', border: '1px solid #EEF0F7', borderRadius: '24px', display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', ['--i' as string]: 2 } as CSSProperties}>
          <div style={{ alignItems: 'baseline', display: 'flex', justifyContent: 'space-between' }}>
            <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '16px', fontWeight: 800 }}>{t('Ta portion', 'Your portion')}</div>
            <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '13px' }}>{p.portion.label}</div>
          </div>
          {p.portion_options.length > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', opacity: loading ? 0.5 : 1 }}>
              {p.portion_options.map((o) => {
                const on = o.amount === p.portion.amount;
                return (
                  <button key={o.amount} className="tap" onClick={() => choosePortion(o.amount)} style={{ backgroundColor: on ? '#5B5BF0' : '#FFFFFF', border: `1px solid ${on ? '#5B5BF0' : '#E3E4F0'}`, borderRadius: '999px', color: on ? '#FFFFFF' : '#2B2B3A', fontFamily: FONT, fontSize: '13px', fontWeight: 700, padding: '8px 12px' }}>
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ display: 'flex', gap: '8px' }}>
            <div style={{ backgroundColor: '#5B5BF0', borderRadius: '18px', display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1.4, padding: '10px 14px' }}>
              <div style={{ color: '#DCDCFF', fontFamily: FONT, fontSize: '12px', fontWeight: 600 }}>{t('Glucides', 'Carbs')}</div>
              <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '26px', fontWeight: 800, lineHeight: '32px' }}>{g(p.per_portion.carbs_g)}</div>
            </div>
            {[[t('dont sucres', 'of which sugars'), p.per_portion.sugars_g], [t('Fibres', 'Fibre'), p.per_portion.fiber_g]].map(([label, v]) => (
              <div key={label as string} style={{ backgroundColor: '#FFFFFF', borderRadius: '18px', display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, padding: '10px 12px' }}>
                <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '12px', fontWeight: 600 }}>{label as string}</div>
                <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', fontWeight: 800, lineHeight: '32px' }}>{g(v as number | null)}</div>
              </div>
            ))}
          </div>
        </div>

        <a href={p.source_url} target="_blank" rel="noreferrer" style={{ color: '#8A8DA8', fontFamily: FONT, fontSize: '12px', lineHeight: '17px', paddingInline: '4px', textDecoration: 'none' }}>
          {t(`Données ${p.source} · code ${p.barcode}. Repère indicatif, ta dose d’insuline suit le protocole de ton médecin.`, `Data from ${p.source} · code ${p.barcode}. Rough guide only, your insulin dose follows your doctor’s protocol.`)}
        </a>
      </div>

      <div style={{ backgroundImage: 'linear-gradient(180deg, #FFFFFF00 0%, #FFFFFF 22%)', bottom: 0, display: 'flex', flexDirection: 'column', gap: '8px', left: 0, padding: '24px 22px 30px', position: 'absolute', width: '100%' }}>
        {p.log_meal && (
          <PrimaryButton onClick={eat} disabled={logged}>{logged ? t('Ajouté à ta journée ✓', 'Added to your day ✓') : t(`Je le mange · ${g(p.log_meal.carbs_g)} de glucides`, `I’m eating it · ${g(p.log_meal.carbs_g)} of carbs`)}</PrimaryButton>
        )}
        <button className="tap" onClick={scanAgain} style={{ color: '#5B5BF0', fontFamily: FONT, fontSize: '16px', fontWeight: 600, height: '44px', textAlign: 'center' }}>
          {t('Scanner un autre produit', 'Scan another product')}
        </button>
      </div>
    </ScreenRoot>
  );
}
