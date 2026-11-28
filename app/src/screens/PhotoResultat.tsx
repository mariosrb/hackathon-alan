// 12 · Résultat repas + diabète (Paper 10C-1)
import { useEffect, useMemo, type CSSProperties } from 'react';
import type { ScreenProps } from '../store';
import { FONT, Img, PrimaryButton, ScreenRoot, StatusBar, TopBar } from '../ui';
import { IMG } from '../data';
import { glyco, type MealDraft } from '../api';
import GlucoseChart from '../components/GlucoseChart';
import { usePolling } from '../hooks/usePolling';
import { approxGrams, sumKnown } from '../lib/meals';
import { hm } from '../lib/time';
import { mealTips } from '../lib/tips';
import { t, lang } from '../lib/i18n';

const tile: CSSProperties = {
  backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '20px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexBasis: '0%',
  flexDirection: 'column', flexGrow: 1, gap: '2px', padding: '12px',
};
const tileLabel: CSSProperties = { color: '#6B6E85', fontFamily: FONT, fontSize: '13px', fontWeight: 600, lineHeight: '16px' };
const tileValue: CSSProperties = { color: '#2B2B3A', fontFamily: FONT, fontSize: '20px', fontWeight: 800, lineHeight: '24px' };
const tip: CSSProperties = { alignItems: 'center', backgroundColor: '#F1F1FE', borderRadius: '18px', display: 'flex', gap: '12px', paddingBlock: '10px', paddingInline: '12px' };
const tipIcon: CSSProperties = { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: '12px', display: 'flex', flexShrink: 0, height: '34px', justifyContent: 'center', width: '34px' };
const emoji: CSSProperties = { color: '#000000', fontFamily: '"Inter", system-ui, sans-serif', fontSize: '17px', lineHeight: '22px' };
const tipText: CSSProperties = { color: '#2B2B3A', flexBasis: '0%', flexGrow: 1, fontFamily: FONT, fontSize: '14px', lineHeight: '19px' };

export default function PhotoResultat({ nav }: ScreenProps) {
  const { lastMeal, photos, connection } = nav.state;
  const meal = lastMeal?.meal;
  const photo = meal ? photos[meal.id] : undefined;
  const fc = lastMeal?.forecast;
  const peak = lastMeal?.predicted_peak;
  const items = meal?.items ?? [];
  const fat = sumKnown(items, 'fat_g');
  const protein = sumKnown(items, 'protein_g');
  const kcal = sumKnown(items, 'kcal');
  const userId = connection?.userId;
  const { data: glucose } = usePolling(() => (userId ? glyco.glucose(userId, 1) : null), 600000, userId);
  const when = meal?.eaten_at ? hm(meal.eaten_at.slice(0, 19)) : '';
  const known = fc?.inputs?.personal_profile;
  const startGlucose = fc?.current?.glucose_mgdl ?? null;
  // conseils pour CE repas ; on évite ceux déjà montés pour les derniers repas
  const tips = useMemo(
    () => (meal ? mealTips(meal, startGlucose, peak?.glucose_mgdl ?? null, nav.state.recentTips) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [meal?.id, lang()],
  );
  const light = (meal?.totals.carbs_g ?? 0) < 20;
  const explain = meal ? explainMeal(meal, peak?.glucose_mgdl ?? null, peak?.time ?? null, startGlucose) : '';
  useEffect(() => {
    if (tips.length) nav.set((s) => ({ recentTips: [...tips.map((x) => x.id), ...s.recentTips.filter((id) => !tips.some((x) => x.id === id))].slice(0, 9) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meal?.id]);

  const watch = () => {
    nav.toast(t('C’est noté, je surveille ta courbe', 'Got it, I’m watching your curve'));
    nav.set({ hubTab: 'aujourdhui' });
    nav.go('hub');
  };

  if (!meal) {
    return (
      <ScreenRoot>
        <StatusBar />
        <TopBar title={t('Mon repas', 'My meal')} onBack={() => nav.back()} />
        <div style={{ color: '#55586F', fontFamily: FONT, fontSize: '16px', padding: '40px 30px', textAlign: 'center' }}>{t('Aucun repas confirmé pour l’instant.', 'No confirmed meal yet.')}</div>
      </ScreenRoot>
    );
  }

  return (
    <ScreenRoot>
      <StatusBar />
      <TopBar title={t('Mon repas', 'My meal')} onBack={() => nav.back()} />
      <div className="hub-scroll" style={{ flex: '1 1 0%', minHeight: 0, overflowY: 'auto', paddingBottom: '150px' }}>
      <div className="rise" style={{ alignItems: 'center', display: 'flex', gap: '12px', paddingInline: '18px', paddingTop: '8px' }}>
        {photo ? (
          <div style={{ backgroundImage: `url(${photo})`, backgroundPosition: '50%', backgroundSize: 'cover', borderRadius: '16px', flexShrink: 0, height: '52px', width: '52px' }} />
        ) : (
          <Img src={IMG.moAvatar} w={52} h={52} />
        )}
        <div style={{ display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1, gap: '2px' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '19px', fontWeight: 800, lineHeight: '24px' }}>{(lang() === 'en' && meal.dish_name_en) || meal.dish_name}</div>
          <div style={{ color: '#6B6E85', fontFamily: FONT, fontSize: '14px', lineHeight: '18px' }}>
            {when}{kcal.value ? t(` · environ ${Math.round(kcal.value / 10) * 10} kcal`, ` · about ${Math.round(kcal.value / 10) * 10} kcal`) : ''}
          </div>
        </div>
      </div>
      <div className="rise" style={{ '--i': 1, display: 'flex', gap: '8px', paddingInline: '15px', paddingTop: '16px' } as CSSProperties}>
        <div style={{ backgroundColor: '#5B5BF0', borderRadius: '20px', display: 'flex', flexBasis: '0%', flexDirection: 'column', flexGrow: 1.35, gap: '2px', paddingBlock: '12px', paddingInline: '14px' }}>
          <div style={{ color: '#DCDCFF', fontFamily: FONT, fontSize: '13px', fontWeight: 600, lineHeight: '16px' }}>{t('Glucides', 'Carbs')}</div>
          <div style={{ color: '#FFFFFF', fontFamily: FONT, fontSize: '28px', fontWeight: 800, lineHeight: '34px' }}>≈ {Math.round(meal.totals.carbs_g)} g</div>
          <div style={{ color: '#DCDCFF', fontFamily: FONT, fontSize: '11px', fontWeight: 600, lineHeight: '14px' }}>{t('Le chiffre clé', 'The key number')}</div>
        </div>
        <div style={tile}>
          <div style={tileLabel}>{t('Lipides', 'Fat')}</div>
          <div style={tileValue}>{approxGrams(fat)}</div>
        </div>
        <div style={tile}>
          <div style={tileLabel}>{t('Protéines', 'Protein')}</div>
          <div style={tileValue}>{approxGrams(protein)}</div>
        </div>
      </div>
      {/* Mo explique ce que ce repas va faire : d'où viennent les glucides, quand arrive le pic, et que c'est normal */}
      <div className="rise" style={{ '--i': 2, alignItems: 'start', backgroundColor: '#F1F1FE', borderRadius: '20px', display: 'flex', gap: '10px', margin: '10px 15px 0', padding: '12px 14px' } as CSSProperties}>
        <Img src={IMG.moAvatar} w={30} h={30} />
        <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', lineHeight: '21px' }}>{explain}</div>
      </div>
      <div className="rise" style={{ '--i': 2, backgroundColor: '#FAFAFE', borderColor: '#EEF0F7', borderRadius: '22px', borderStyle: 'solid', borderWidth: '1px', display: 'flex', flexDirection: 'column', gap: '8px', marginLeft: '15px', marginRight: '15px', marginTop: '10px', paddingBottom: '10px', paddingInline: '16px', paddingTop: '14px' } as CSSProperties}>
        <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>{t('Effet sur ta glycémie', 'Effect on your glucose')}</div>
          <div style={{ backgroundColor: '#FFF1E6', borderRadius: '999px', paddingBlock: '4px', paddingInline: '10px' }}>
            <div style={{ color: '#C2621F', fontFamily: FONT, fontSize: '12px', fontWeight: 700, lineHeight: '16px' }}>
              {peak?.glucose_mgdl && peak.time ? t(`Pic ~${peak.glucose_mgdl} vers ${hm(peak.time)}`, `Peak ~${peak.glucose_mgdl} around ${hm(peak.time)}`) : t('Pas de pic prévu', 'No peak expected')}
            </div>
          </div>
        </div>
        {fc?.status === 'ok' && glucose ? (
          <GlucoseChart readings={glucose.readings} now={fc.current?.time ?? glucose.now} curve={fc.curve} pastHours={0.75} height={160} />
        ) : (
          <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '13px', padding: '8px 0' }}>{fc?.message ?? t('Je calcule ta courbe…', 'Working out your curve…')}</div>
        )}
        <div style={{ color: '#7A7D96', fontFamily: FONT, fontSize: '12px', lineHeight: '17px' }}>
          {known
            ? t('Prévision calculée sur ta courbe et ce repas. La bande montre où tu devrais être, 8 fois sur 10.', 'Forecast based on your curve and this meal. The band shows where you should be, 8 times out of 10.')
            : t('Estimation large : je te connais depuis peu. Elle s’affine chaque jour.', 'Wide estimate: I’ve only just got to know you. It gets sharper every day.')}
        </div>
      </div>
      <div className="rise" style={{ '--i': 3, display: 'flex', flexDirection: 'column', gap: '8px', paddingInline: '15px', paddingTop: '12px' } as CSSProperties}>
        <div style={{ alignItems: 'center', display: 'flex', gap: '8px', paddingInline: '4px' }}>
          <Img src={IMG.moAvatar} w={26} h={26} />
          <div style={{ color: '#2B2B3A', fontFamily: FONT, fontSize: '15px', fontWeight: 700, lineHeight: '18px' }}>{light ? t('Bon à savoir', 'Good to know') : t('Pour adoucir le pic', 'To soften the peak')}</div>
        </div>
        {tips.map((tp) => (
          <div key={tp.id} style={tip}>
            <div style={tipIcon}><div style={emoji}>{tp.emoji}</div></div>
            <div style={tipText}>{tp.text}</div>
          </div>
        ))}
      </div>
      </div>
      <div style={{ alignItems: 'center', backgroundImage: 'linear-gradient(180deg, #FFFFFF00 0%, #FFFFFF 22%)', bottom: '0px', display: 'flex', flexDirection: 'column', gap: '10px', left: '0px', padding: '24px 22px 30px', position: 'absolute', width: '100%' }}>
        <PrimaryButton onClick={watch} style={{ width: '346px' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" style={{ display: 'inline-block', flexShrink: 0 }}>
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>{t('Me prévenir si ça monte trop', 'Warn me if it goes too high')}</div>
        </PrimaryButton>
        <div style={{ color: '#8A8DA8', fontFamily: FONT, fontSize: '12px', lineHeight: '16px', textAlign: 'center' }}>
          {t('Estimation indicative. Ta dose d’insuline suit le protocole de ton médecin.', 'Rough estimate. Your insulin dose follows your doctor’s protocol.')}
        </div>
      </div>
    </ScreenRoot>
  );
}

// Une phrase simple pour quelqu'un qui découvre son diabète : les glucides font monter, d'où ils viennent,
// quand arrive le pic, et que c'est normal.
function explainMeal(meal: MealDraft, peak: number | null, peakTime: string | null, start: number | null): string {
  const carbs = Math.round(meal.totals.carbs_g ?? 0);
  if (carbs < 15) return t(`Ce repas contient très peu de glucides (≈ ${carbs} g) : ta glycémie devrait à peine bouger.`, `This meal has very few carbs (≈ ${carbs} g): your glucose should barely move.`);
  const items = [...(meal.items ?? [])].filter((i) => (i.nutrients?.carbs_g ?? 0) > 0).sort((a, b) => (b.nutrients.carbs_g ?? 0) - (a.nutrients.carbs_g ?? 0));
  const main = items[0];
  const source = main && (main.nutrients.carbs_g ?? 0) >= carbs * 0.5 ? t(`, surtout dans ${main.name.toLowerCase()}`, `, mostly in ${(main.name_en || main.name).toLowerCase()}`) : '';
  const rise = peak && peakTime
    ? t(` Ta glycémie va monter${start ? ` de ${start}` : ''} vers ${peak} vers ${hm(peakTime)}, puis redescendre.`, ` Your glucose will rise${start ? ` from ${start}` : ''} to about ${peak} around ${hm(peakTime)}, then come back down.`)
    : t(' Ta glycémie va monter un peu, puis redescendre.', ' Your glucose will rise a little, then come back down.');
  return t(`Ce repas t’apporte ≈ ${carbs} g de glucides${source} : ce sont eux qui font monter le sucre dans le sang.${rise} C’est l’effet normal d’un repas.`, `This meal gives you ≈ ${carbs} g of carbs${source}: they’re what raises the sugar in your blood.${rise} It’s the normal effect of a meal.`);
}
